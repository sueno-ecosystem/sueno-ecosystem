import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { PostEditor } from "@/components/posts/PostEditor";

export const dynamic = "force-dynamic";

export default async function NewPostPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [supabase, session, membershipEnabled, params] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
    searchParams,
  ]);

  if (session.status !== "ok" || (session.role !== "owner" && session.role !== "editor")) {
    redirect("/posts");
  }

  const [{ data: pillars }, { data: videos }, { data: series }] = await Promise.all([
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase
      .from("videos")
      .select("id, title, title_es, slug, video_key, poster_key, duration_seconds")
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("series").select("id, title, title_es").order("position", { ascending: true }),
  ]);

  const initialType =
    params.type === "episode" || params.type === "video" ? params.type : "article";

  return (
    <PostEditor
      initialPost={null}
      defaultType={initialType}
      pillars={pillars ?? []}
      videos={videos ?? []}
      seriesList={series ?? []}
      role={session.role}
      membershipEnabled={membershipEnabled}
    />
  );
}
