import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { VideosTable } from "@/components/videos/VideosTable";
import { SeriesManager } from "@/components/videos/SeriesManager";

export const dynamic = "force-dynamic";

export default async function VideosPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [supabase, session, params, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
    getMembershipEnabled(),
  ]);

  const [{ data: videos }, { data: pillars }, { data: series }, { data: seriesItems }] =
    await Promise.all([
      supabase
        .from("videos")
        .select("*")
        .order("sort", { ascending: true })
        .order("updated_at", { ascending: false }),
      supabase.from("pillars").select("*").order("sort", { ascending: true }),
      supabase.from("series").select("*").order("position", { ascending: true }),
      supabase.from("series_items").select("*").order("position", { ascending: true }),
    ]);

  const role = session.status === "ok" ? session.role : "reviewer";
  const canEdit = role === "owner" || role === "editor";

  return (
    <div className="space-y-6">
      <ContentTabs active="videos" membershipEnabled={membershipEnabled} />
      <SeriesManager
        initialSeries={series ?? []}
        initialItems={seriesItems ?? []}
        videos={videos ?? []}
        pillars={pillars ?? []}
        role={role}
      />
      <VideosTable
        initialVideos={videos ?? []}
        pillars={pillars ?? []}
        canEdit={canEdit}
        membershipEnabled={membershipEnabled}
        openNewOnMount={params.new === "1"}
      />
    </div>
  );
}
