import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { mediaStorage } from "@/lib/media/r2";
import {
  isMediaConfiguredFor,
  missingMediaEnvVars,
  validateMediaUpload,
  type PresignRequest,
} from "@/lib/media/storage";

const NO_STORE = { "Cache-Control": "private, no-store" };

const MAX_BODY_BYTES = 10_240;

const PresignBodySchema = z
  .object({
    kind: z.enum([
      "video",
      "poster",
      "captions_en",
      "captions_es",
      "product",
      "store_product_image",
      "post_cover",
      "series_cover",
      "podcast_cover",
      "bundle",
      "partner",
      "testimonial_photo",
      "site_og",
    ]),
    entityId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
    contentType: z.string().min(1).max(100),
    sizeBytes: z.number().int().positive(),
    visibility: z.enum(["free", "members"]).optional(),
  })
  .strict();

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "Supabase not configured" },
      { status: 503, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: canEdit } = await supabase.rpc("can_edit");
  if (!canEdit) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = PresignBodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  let visibility = parsed.data.visibility ?? "free";
  if (parsed.data.kind === "video") {
    const { data: video } = await supabase
      .from("videos")
      .select("access")
      .eq("id", parsed.data.entityId)
      .maybeSingle();
    visibility = video?.access === "free" ? "free" : "members";
  }

  if (!isMediaConfiguredFor(parsed.data.kind, visibility)) {
    const missing = missingMediaEnvVars(parsed.data.kind, visibility);
    console.error(
      JSON.stringify({
        event: "media_storage_not_configured",
        kind: parsed.data.kind,
        missing,
      })
    );
    return Response.json(
      {
        error: `El almacenamiento de imágenes (Cloudflare R2) no está configurado en este entorno (falta: ${missing.join(", ")}).`,
      },
      { status: 503, headers: NO_STORE }
    );
  }

  const payload: PresignRequest = {
    kind: parsed.data.kind,
    entityId: parsed.data.entityId,
    contentType: parsed.data.contentType,
    sizeBytes: parsed.data.sizeBytes,
    visibility,
  };

  const validationError = validateMediaUpload(payload);
  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  try {
    const presigned = await mediaStorage.createPresignedPut(payload);
    return Response.json(presigned, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    console.error(JSON.stringify({ event: "media_presign_error", message: String(err) }));
    return Response.json({ error: "Failed to create upload URL" }, { status: 500 });
  }
}
