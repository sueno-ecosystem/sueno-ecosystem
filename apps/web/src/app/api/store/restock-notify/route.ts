import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@galene/shared";
import {
  checkRestockEmailLimit,
  checkRestockIpLimit,
} from "@/lib/auth-rate-limit";
import { getWebStripeLivemode } from "@/lib/store";
import { createClient as createServerSupabase, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const RestockNotifySchema = z
  .object({
    variantId: z.string().uuid(),
    email: z.string().trim().toLowerCase().max(254).email(),
  })
  .strict();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "unknown";
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

/**
 * Registers a back-in-stock notification request for an active variant.
 * Always returns uniform `{ ok: true }` on valid input to prevent enumeration.
 */
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return Response.json(
      { error: "El aviso de reposición no está disponible aún." },
      { status: 503, headers: NO_STORE }
    );
  }

  const ip = clientIp(req);
  if (!checkRestockIpLimit(ip)) {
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

  const parsed = RestockNotifySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Ingresa un correo válido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { variantId, email } = parsed.data;
  if (!checkRestockEmailLimit(email)) {
    return Response.json(
      { error: "Demasiados intentos con este correo. Espera unos minutos." },
      { status: 429, headers: NO_STORE }
    );
  }

  // Attach user_id if signed in (verified via getUser).
  let userId: string | null = null;
  if (isSupabaseConfigured()) {
    try {
      const authSupabase = await createServerSupabase();
      const { data } = await authSupabase.auth.getUser();
      userId = data.user?.id ?? null;
    } catch {
      userId = null;
    }
  }

  const service = createSupabaseClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const livemode = getWebStripeLivemode();
  const { data: variant } = await service
    .from("store_product_variants")
    .select("id")
    .eq("id", variantId)
    .eq("active", true)
    .eq("livemode", livemode)
    .maybeSingle();

  if (!variant) {
    // Uniform response to avoid variant ID enumeration.
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  const { error } = await service
    .from("store_restock_requests")
    .upsert(
      {
        variant_id: variant.id,
        email,
        user_id: userId,
      },
      { onConflict: "variant_id,email", ignoreDuplicates: true }
    );

  if (error) {
    console.error(JSON.stringify({ event: "restock_notify_error", code: error.code ?? "unknown" }));
    return Response.json(
      { error: "No pudimos guardar tu aviso. Intenta de nuevo." },
      { status: 500, headers: NO_STORE }
    );
  }

  return Response.json({ ok: true }, { headers: NO_STORE });
}
