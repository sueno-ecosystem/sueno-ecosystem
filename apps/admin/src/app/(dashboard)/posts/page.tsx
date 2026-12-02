import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { PostsTable } from "@/components/posts/PostsTable";

export const dynamic = "force-dynamic";

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [supabase, session, params] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
  ]);

  const [{ data: posts }, { data: pillars }] = await Promise.all([
    supabase
      .from("posts")
      .select("*")
      .order("pinned_this_week", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
  ]);

  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");

  return (
    <PostsTable
      initialPosts={posts ?? []}
      pillars={pillars ?? []}
      canEdit={canEdit}
      openNewOnMount={params.new === "1"}
    />
  );
}
