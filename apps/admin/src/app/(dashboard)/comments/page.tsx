import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { CommentsModerationQueue } from "@/components/comments/CommentsModerationQueue";

export const dynamic = "force-dynamic";

export default async function CommentsPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  const role = session.status === "ok" ? session.role : "reviewer";

  const [
    { data: comments },
    { data: reports },
    { data: bans },
    { data: posts },
    { data: likeCounts },
    { data: setting },
  ] = await Promise.all([
    supabase.from("comments").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("comment_reports").select("*").order("created_at", { ascending: false }).limit(200),
    supabase.from("comment_bans").select("*").order("created_at", { ascending: false }).limit(100),
    supabase
      .from("posts")
      .select("id, title, title_es, excerpt, excerpt_es, slug, type, status, cover_key, published_at")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("post_like_counts").select("post_id, likes_count"),
    supabase.from("app_settings").select("value").eq("key", "comments_enabled").maybeSingle(),
  ]);

  const likesByPostId: Record<string, number> = {};
  for (const row of likeCounts ?? []) {
    likesByPostId[row.post_id] = row.likes_count;
  }

  const commentsEnabled = setting?.value === false ? false : true;

  return (
    <div className="space-y-4">
      <ContentTabs active="comments" membershipEnabled={membershipEnabled} />
      <CommentsModerationQueue
        initialComments={comments ?? []}
        initialReports={reports ?? []}
        initialBans={bans ?? []}
        posts={posts ?? []}
        likesByPostId={likesByPostId}
        initialCommentsEnabled={commentsEnabled}
        role={role}
      />
    </div>
  );
}
