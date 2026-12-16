import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { z } from "zod";
import type { Database } from "@galene/shared";
import { publicMediaUrl } from "@/lib/store";
import {
  checkPlaybackRateLimit,
  isMembersR2Configured,
  signMembersVideoUrl,
} from "@/lib/media-playback";

const NO_STORE = { "Cache-Control": "private, no-store" };
const UuidSchema = z.string().uuid();

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "unknown";
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

/**
 * Playback URL resolver for published videos:
 *   - Free published videos: returns public media URL.
 *   - Members videos (or unknown/unpublished IDs): requires authenticated user +
 *     `is_active_member()`, returning uniform 401/403 without leaking whether an ID exists.
 *   - Never logs signed URLs.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!checkPlaybackRateLimit(clientIp(req))) {
    return Response.json({ error: "Too many requests" }, { status: 429, headers: NO_STORE });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnon) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: NO_STORE });
  }

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);

  const cookieStore = await cookies();
  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Read-only route handler
      },
    },
  });

  // Check if it's a published free video first (publicly playable).
  if (idParsed.success) {
    const { data: freeVideo } = await supabase
      .from("videos")
      .select("id, video_key, access")
      .eq("id", idParsed.data)
      .eq("status", "published")
      .eq("access", "free")
      .maybeSingle();

    if (freeVideo?.video_key) {
      const url = publicMediaUrl(freeVideo.video_key);
      if (!url) {
        return Response.json({ error: "Unavailable" }, { status: 503, headers: NO_STORE });
      }
      return Response.json(
        { url, expiresAt: null, access: "free" },
        { headers: NO_STORE }
      );
    }
  }

  const { data: membershipEnabledRaw } = await supabase.rpc("is_membership_enabled");
  const membershipEnabled = Boolean(membershipEnabledRaw);

  // When membership is ON, require authentication + active membership BEFORE revealing
  // whether a members-only video exists. When membership is OFF (Phase 1), skip the
  // membership check while keeping the private galene-members bucket signing intact.
  if (membershipEnabled) {
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const { data: isActive } = await supabase.rpc("is_active_member");
    if (!isActive) {
      return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }
  }

  if (!idParsed.success) {
    return Response.json({ error: "Unavailable" }, { status: 404, headers: NO_STORE });
  }

  const { data: memberVideo } = await supabase
    .from("videos")
    .select("id, video_key, duration_seconds")
    .eq("id", idParsed.data)
    .eq("status", "published")
    .maybeSingle();

  if (!memberVideo?.video_key) {
    return Response.json({ error: "Unavailable" }, { status: 404, headers: NO_STORE });
  }

  if (!isMembersR2Configured()) {
    return Response.json({ error: "Media storage not configured" }, { status: 503, headers: NO_STORE });
  }

  try {
    const signed = await signMembersVideoUrl(
      memberVideo.video_key,
      memberVideo.duration_seconds
    );
    return Response.json(
      { url: signed.url, expiresAt: signed.expiresAt, access: "members" },
      { headers: NO_STORE }
    );
  } catch {
    console.error(JSON.stringify({ event: "members_video_sign_error" }));
    return Response.json({ error: "Playback unavailable" }, { status: 500, headers: NO_STORE });
  }
}
