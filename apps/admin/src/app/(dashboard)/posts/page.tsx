import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { PostsTable } from "@/components/posts/PostsTable";

export const dynamic = "force-dynamic";

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; type?: string }>;
}) {
  const [supabase, session, params, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
    getMembershipEnabled(),
  ]);

  const [{ data: posts }, { data: pillars }, { data: likeCounts }] = await Promise.all([
    supabase
      .from("posts")
      .select("*")
      .order("pinned_this_week", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase.from("post_like_counts").select("post_id, likes_count"),
  ]);

  const likesByPostId: Record<string, number> = {};
  for (const row of likeCounts ?? []) {
    likesByPostId[row.post_id] = row.likes_count;
  }

  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");
  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  const initialTypeFilter =
    params.type === "article" || params.type === "episode" || params.type === "video"
      ? params.type
      : "all";

  return (
    <div className="space-y-4">
      <ContentTabs active="posts" membershipEnabled={membershipEnabled} />
      <PostsTable
        initialPosts={posts ?? []}
        likesByPostId={likesByPostId}
        pillars={pillars ?? []}
        canEdit={canEdit}
        webBaseUrl={webBaseUrl}
        membershipEnabled={membershipEnabled}
        initialTypeFilter={initialTypeFilter}
        openNewOnMount={params.new === "1"}
      />
    </div>
  );
}
