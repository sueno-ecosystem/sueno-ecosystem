import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { mediaStorage, presignMultipartVideoPart } from "@/lib/media/r2";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const PartSchema = z
  .object({
    videoId: z.string().uuid(),
    uploadId: z.string().min(1).max(512),
    partNumber: z.number().int().min(1).max(10_000),
  })
  .strict();

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !mediaStorage.isConfigured()) {
    return Response.json({ error: "Media storage not configured" }, { status: 503, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

  const { data: canEdit } = await supabase.rpc("can_edit");
  if (!canEdit) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413, headers: NO_STORE });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
  }

  const parsed = PartSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400, headers: NO_STORE });
  }

  const { data: video } = await supabase
    .from("videos")
    .select("id, access")
    .eq("id", parsed.data.videoId)
    .maybeSingle();

  if (!video) {
    return Response.json({ error: "Video not found" }, { status: 404, headers: NO_STORE });
  }

  try {
    const result = await presignMultipartVideoPart({
      videoId: video.id,
      visibility: video.access === "free" ? "free" : "members",
      uploadId: parsed.data.uploadId,
      partNumber: parsed.data.partNumber,
    });
    return Response.json(result, { headers: NO_STORE });
  } catch {
    console.error(JSON.stringify({ event: "multipart_part_presign_error" }));
    return Response.json({ error: "Failed to sign upload part" }, { status: 500, headers: NO_STORE });
  }
}
