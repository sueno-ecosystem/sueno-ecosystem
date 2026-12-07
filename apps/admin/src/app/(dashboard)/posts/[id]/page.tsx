import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { PostEditor } from "@/components/posts/PostEditor";

export const dynamic = "force-dynamic";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, supabase, session, membershipEnabled] = await Promise.all([
    params,
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);

  if (session.status !== "ok") notFound();

  const [{ data: post }, { data: pillars }, { data: videos }, { data: series }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).single(),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase
      .from("videos")
      .select("id, title, title_es, slug, video_key, poster_key, duration_seconds")
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("series").select("id, title, title_es").order("position", { ascending: true }),
  ]);

  if (!post) notFound();

  let initialSeriesId: string | null = null;
  if (post.video_id) {
    const { data: si } = await supabase
      .from("series_items")
      .select("series_id")
      .eq("video_id", post.video_id)
      .maybeSingle();
    initialSeriesId = si?.series_id ?? null;
  }

  return (
    <PostEditor
      initialPost={post}
      pillars={pillars ?? []}
      videos={videos ?? []}
      seriesList={series ?? []}
      initialSeriesId={initialSeriesId}
      role={session.role}
      membershipEnabled={membershipEnabled}
    />
  );
}
