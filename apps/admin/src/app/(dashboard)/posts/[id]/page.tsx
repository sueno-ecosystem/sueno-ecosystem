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

  const [{ data: post }, { data: pillars }, { data: videos }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).single(),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase
      .from("videos")
      .select("id, title, title_es, slug")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  if (!post) notFound();

  return (
    <PostEditor
      initialPost={post}
      pillars={pillars ?? []}
      videos={videos ?? []}
      role={session.role}
      membershipEnabled={membershipEnabled}
    />
  );
}
