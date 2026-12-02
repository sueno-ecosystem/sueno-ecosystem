import { z } from "zod";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;

const MagicLinkSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).email(),
    next: z.string().max(120).optional(),
    turnstileToken: z.string().max(2048).optional(),
  })
  .strict();

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "El acceso aún no está configurado." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Solicitud demasiado grande." },
      { status: 413, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json(
      { error: "Solicitud inválida." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const parsed = MagicLinkSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Ingresa un correo válido." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (turnstileSecret) {
    if (!parsed.data.turnstileToken) {
      return Response.json(
        { error: "Completa la verificación antes de continuar." },
        { status: 400, headers: { "Cache-Control": "private, no-store" } }
      );
    }
    try {
      const verifyRes = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          body: new URLSearchParams({
            secret: turnstileSecret,
            response: parsed.data.turnstileToken,
          }),
        }
      );
      const verifyJson = (await verifyRes.json()) as { success?: boolean };
      if (!verifyJson.success) {
        return Response.json(
          { error: "No pudimos verificar que no eres un robot." },
          { status: 400, headers: { "Cache-Control": "private, no-store" } }
        );
      }
    } catch {
      return Response.json(
        { error: "Error al verificar seguridad. Intenta de nuevo." },
        { status: 502, headers: { "Cache-Control": "private, no-store" } }
      );
    }
  }

  const safeNext = safeRedirectPath(parsed.data.next, "/account");
  const origin = new URL(req.url).origin;

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`,
      },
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
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
