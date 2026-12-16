import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const ProfileUpdateSchema = z
  .object({
    display_name: z.string().trim().max(40).nullable().optional(),
    locale: z.enum(["es", "en"]).optional(),
    marketing_opt_in: z.boolean().optional(),
    complete_onboarding: z.boolean().optional(),
  })
  .strict();

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "Servicio no disponible." },
      { status: 503, headers: NO_STORE }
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

  const parsed = ProfileUpdateSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Datos inválidos." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const patch: {
    display_name?: string | null;
    locale?: "es" | "en";
    marketing_opt_in?: boolean;
    onboarding_completed_at?: string;
  } = {};

  if (parsed.data.display_name !== undefined) {
    patch.display_name =
      parsed.data.display_name && parsed.data.display_name.length > 0
        ? parsed.data.display_name
        : null;
  }
  if (parsed.data.locale !== undefined) {
    patch.locale = parsed.data.locale;
  }
  if (parsed.data.marketing_opt_in !== undefined) {
    patch.marketing_opt_in = parsed.data.marketing_opt_in;
  }
  if (parsed.data.complete_onboarding) {
    patch.onboarding_completed_at = new Date().toISOString();
  }

  if (Object.keys(patch).length === 0) {
    return Response.json({ ok: true }, { headers: NO_STORE });
  }

  const { error: updateErr } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", user.id);

  if (updateErr) {
    console.error(JSON.stringify({ event: "profile_onboarding_update_error" }));
    return Response.json(
      { error: "No pudimos guardar tus preferencias." },
      { status: 500, headers: NO_STORE }
    );
  }

  return Response.json({ ok: true }, { headers: NO_STORE });
}
