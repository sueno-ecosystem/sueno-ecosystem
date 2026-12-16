import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { getSiteUrl } from "@/lib/site";
import { ContentTabs } from "@/components/ContentTabs";
import { SitePagesManager } from "@/components/pages/SitePagesManager";

export const dynamic = "force-dynamic";

export default async function SitePagesPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const [supabase, session, membershipEnabled, params] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
    searchParams,
  ]);
  const role = session.status === "ok" ? session.role : "reviewer";

  const [{ data: rows }, { data: podcastShow }] = await Promise.all([
    supabase.from("site_content").select("*").order("key", { ascending: true }),
    supabase.from("podcast_show").select("*").eq("id", 1).maybeSingle(),
  ]);

  const webBaseUrl = getSiteUrl();
  const initialSection =
    params.section === "podcast"
      ? "podcast.show"
      : params.section === "seo"
        ? "site.seo"
        : undefined;

  return (
    <div className="space-y-4">
      <ContentTabs active="pages" membershipEnabled={membershipEnabled} />
      <SitePagesManager
        initialRows={rows ?? []}
        initialPodcastShow={podcastShow ?? null}
        initialSection={initialSection}
        role={role}
        webBaseUrl={webBaseUrl}
      />
    </div>
  );
}
