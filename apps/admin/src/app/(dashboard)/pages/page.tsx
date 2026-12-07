import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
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

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <div className="space-y-4">
      <ContentTabs active="pages" membershipEnabled={membershipEnabled} />
      <SitePagesManager
        initialRows={rows ?? []}
        initialPodcastShow={podcastShow ?? null}
        initialSection={params.section === "podcast" ? "podcast.show" : undefined}
        role={role}
        webBaseUrl={webBaseUrl}
      />
    </div>
  );
}
