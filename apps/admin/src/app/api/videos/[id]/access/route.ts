import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { mediaStorage, prepareCrossBucketVideoMove } from "@/lib/media/r2";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };
const UuidSchema = z.string().uuid();

const AccessSchema = z
  .object({
    access: z.enum(["free", "members"]),
  })
  .strict();

/**
 * Safely switches a video between `free` (galene-media) and `members` (galene-members):
 *   1. Permission check: `members -> free` is owner-only; `free -> members` is owner/editor.
 *   2. CopyObject -> HeadObject verify size.
 *   3. Update `videos.access` in Supabase (fires `videos_audit` trigger with actor = auth.uid()).
 *   4. Delete source object; if step 3 fails, delete destination copy and keep original untouched.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase not configured" }, { status: 503, headers: NO_STORE });
  }

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) {
    return Response.json({ error: "Invalid video ID" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

  const { data: role } = await supabase.rpc("admin_role");
  if (role !== "owner" && role !== "editor") {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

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

  const parsed = AccessSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400, headers: NO_STORE });
  }

  const nextAccess = parsed.data.access;

  const { data: video, error: fetchErr } = await supabase
    .from("videos")
    .select("*")
    .eq("id", idParsed.data)
    .maybeSingle();

  if (fetchErr) {
    return Response.json({ error: "Failed to load video" }, { status: 500, headers: NO_STORE });
  }
  if (!video) {
    return Response.json({ error: "Video not found" }, { status: 404, headers: NO_STORE });
  }

  if (video.access === nextAccess) {
    return Response.json({ video, moved: false }, { headers: NO_STORE });
  }

  // Making a paid (members) video public (free) is owner-only.
  if (video.access === "members" && nextAccess === "free" && role !== "owner") {
    return Response.json(
      { error: "Only owners can make a members video public." },
      { status: 403, headers: NO_STORE }
    );
  }

  let preparedMove: Awaited<ReturnType<typeof prepareCrossBucketVideoMove>> = { hasObject: false };

  if (video.video_key) {
    if (!mediaStorage.isConfigured()) {
      return Response.json(
        { error: "Media storage not configured; cannot move video between buckets." },
        { status: 503, headers: NO_STORE }
      );
    }

    try {
      preparedMove = await prepareCrossBucketVideoMove({
        key: video.video_key,
        fromVisibility: video.access === "free" ? "free" : "members",
        toVisibility: nextAccess,
      });
    } catch {
      console.error(JSON.stringify({ event: "video_bucket_copy_failed", videoId: video.id }));
      return Response.json(
        { error: "Failed to copy video to destination bucket. Original kept intact." },
        { status: 502, headers: NO_STORE }
      );
    }
  }

  const { data: updated, error: updateErr } = await supabase
    .from("videos")
    .update({ access: nextAccess })
    .eq("id", video.id)
    .select("*")
    .single();

  if (updateErr || !updated) {
    if (preparedMove.hasObject) {
      await preparedMove.rollbackDest();
    }
    console.error(JSON.stringify({ event: "video_access_db_update_failed", videoId: video.id }));
    return Response.json(
      { error: "Failed to update video access. Original kept intact." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (preparedMove.hasObject) {
    try {
      await preparedMove.commitDeleteSource();
    } catch {
      // DB and destination copy are valid; log cleanup warning without failing the request.
      console.error(
        JSON.stringify({
          event: "video_bucket_source_delete_failed",
          videoId: video.id,
          sourceBucket: preparedMove.sourceBucket,
        })
      );
    }
  }

  console.info(
    JSON.stringify({
      event: "video_access_changed",
      videoId: video.id,
      from: video.access,
      to: nextAccess,
      movedObject: preparedMove.hasObject,
    })
  );

  return Response.json({ video: updated, moved: preparedMove.hasObject }, { headers: NO_STORE });
}
