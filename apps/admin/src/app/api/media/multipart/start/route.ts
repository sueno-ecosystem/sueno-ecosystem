import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { mediaStorage, startMultipartVideoUpload } from "@/lib/media/r2";
import { MAX_VIDEO_BYTES, isAllowedVideoContentType } from "@/lib/media/storage";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const StartSchema = z
  .object({
    videoId: z.string().uuid(),
    contentType: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((v) => isAllowedVideoContentType(v), "Unsupported video format"),
    sizeBytes: z.number().int().positive().max(MAX_VIDEO_BYTES),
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

  const parsed = StartSchema.safeParse(json);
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
    const result = await startMultipartVideoUpload({
      videoId: video.id,
      visibility: video.access === "free" ? "free" : "members",
      contentType: parsed.data.contentType,
      sizeBytes: parsed.data.sizeBytes,
    });
    return Response.json(result, { headers: NO_STORE });
  } catch {
    console.error(JSON.stringify({ event: "multipart_start_error" }));
    return Response.json({ error: "Failed to start multipart upload" }, { status: 500, headers: NO_STORE });
  }
}
