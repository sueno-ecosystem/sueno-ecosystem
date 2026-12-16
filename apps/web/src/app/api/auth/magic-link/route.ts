import { z } from "zod";
import {
  checkMagicLinkEmailLimit,
  checkMagicLinkIpLimit,
} from "@/lib/auth-rate-limit";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const MagicLinkSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).email(),
    next: z.string().max(120).optional(),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "unknown";
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

function isProductionEnv(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV)
  );
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "El acceso aún no está configurado." },
      { status: 503, headers: NO_STORE }
    );
  }

  const ip = clientIp(req);
  if (!checkMagicLinkIpLimit(ip)) {
    return Response.json(
      { error: "Demasiados intentos. Espera unos minutos antes de volver a intentar." },
      { status: 429, headers: NO_STORE }
    );
  }

  const cl = req.headers.get("content-length");
  if (cl && Number(cl) > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Solicitud demasiado grande." },
      { status: 413, headers: NO_STORE }
    );
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Solicitud demasiado grande." },
      { status: 413, headers: NO_STORE }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json(
      { error: "Solicitud inválida." },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = MagicLinkSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Ingresa un correo válido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (isProductionEnv() && !turnstileSecret) {
    console.error(JSON.stringify({ event: "magic_link_turnstile_missing_in_prod" }));
    return Response.json(
      { error: "La verificación de seguridad no está disponible en este momento." },
      { status: 503, headers: NO_STORE }
    );
  }

  if (turnstileSecret) {
    if (!parsed.data.turnstileToken) {
      return Response.json(
        { error: "Completa la verificación antes de continuar." },
        { status: 400, headers: NO_STORE }
      );
    }
    try {
      const form = new URLSearchParams({
        secret: turnstileSecret,
        response: parsed.data.turnstileToken,
      });
      if (ip !== "unknown") {
        form.set("remoteip", ip);
      }

      const verifyRes = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          body: form,
        }
      );
      const verifyJson = (await verifyRes.json()) as { success?: boolean };
      if (!verifyJson.success) {
        return Response.json(
          { error: "No pudimos verificar que no eres un robot." },
          { status: 400, headers: NO_STORE }
        );
      }
    } catch {
      return Response.json(
        { error: "Error al verificar seguridad. Intenta de nuevo." },
        { status: 502, headers: NO_STORE }
      );
    }
  }

  // Per-email throttling returns uniform 200 to prevent account enumeration.
  if (!checkMagicLinkEmailLimit(parsed.data.email)) {
    console.info(JSON.stringify({ event: "magic_link_email_throttled" }));
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  const safeNext = parsed.data.next ? safeRedirectPath(parsed.data.next, "") : "";
  const origin = new URL(req.url).origin;
  const emailRedirectTo = safeNext
    ? `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`
    : `${origin}/auth/callback`;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: { emailRedirectTo },
    });
    if (error) {
      console.error(JSON.stringify({ event: "magic_link_send_error" }));
    } else {
      console.info(JSON.stringify({ event: "magic_link_requested", status: "ok" }));
    }
  } catch {
    console.error(JSON.stringify({ event: "magic_link_exception" }));
  }

  // Uniform response prevents account enumeration (docs/security.md §8.1).
  return Response.json({ ok: true }, { headers: NO_STORE });
}
