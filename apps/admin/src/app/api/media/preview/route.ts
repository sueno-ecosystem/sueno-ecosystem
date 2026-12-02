import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createVideoPlaybackUrl, mediaStorage } from "@/lib/media/r2";

const NO_STORE = { "Cache-Control": "private, no-store" };
const UuidSchema = z.string().uuid();

/**
 * Admin preview URL generator for both `galene-media` (free) and `galene-members` (members).
 * Never logs signed URLs.
 */
export async function GET(req: Request) {
  if (!isSupabaseConfigured() || !mediaStorage.isConfigured()) {
    return Response.json({ error: "Media storage not configured" }, { status: 503, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });

  const { searchParams } = new URL(req.url);
  const parsed = UuidSchema.safeParse(searchParams.get("videoId"));
  if (!parsed.success) {
    return Response.json({ error: "Invalid videoId" }, { status: 400, headers: NO_STORE });
  }

  const { data: video } = await supabase
    .from("videos")
    .select("id, video_key, access, duration_seconds")
    .eq("id", parsed.data)
    .maybeSingle();

  if (!video || !video.video_key) {
    return Response.json({ error: "Video media not found" }, { status: 404, headers: NO_STORE });
  }

  try {
    const playback = await createVideoPlaybackUrl({
      key: video.video_key,
      visibility: video.access === "free" ? "free" : "members",
      durationSeconds: video.duration_seconds,
    });
    return Response.json(
      { url: playback.url, expiresAt: playback.expiresAt, access: video.access },
      { headers: NO_STORE }
    );
  } catch {
    console.error(JSON.stringify({ event: "admin_video_preview_error" }));
    return Response.json({ error: "Failed to generate preview URL" }, { status: 500, headers: NO_STORE });
  }
}
