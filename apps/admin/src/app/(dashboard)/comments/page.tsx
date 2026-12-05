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
    { data: setting },
  ] = await Promise.all([
    supabase.from("comments").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("comment_reports").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("comment_bans").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("posts").select("id, title, slug").limit(100),
    supabase.from("app_settings").select("value").eq("key", "comments_enabled").maybeSingle(),
  ]);

  const commentsEnabled = setting?.value === false ? false : true;

  return (
    <div className="space-y-4">
      <ContentTabs active="comments" membershipEnabled={membershipEnabled} />
      <CommentsModerationQueue
        initialComments={comments ?? []}
        initialReports={reports ?? []}
        initialBans={bans ?? []}
        posts={posts ?? []}
        initialCommentsEnabled={commentsEnabled}
        role={role}
      />
    </div>
  );
}
