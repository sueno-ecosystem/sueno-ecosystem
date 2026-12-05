import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { PodcastManager } from "@/components/podcast/PodcastManager";

export const dynamic = "force-dynamic";

export default async function PodcastPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  const role = session.status === "ok" ? session.role : "reviewer";

  const [{ data: show }, { data: episodes }, { data: pillars }] = await Promise.all([
    supabase.from("podcast_show").select("*").eq("id", 1).maybeSingle(),
    supabase
      .from("posts")
      .select("*")
      .eq("type", "episode")
      .order("episode_number", { ascending: false, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
  ]);

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <div className="space-y-4">
      <ContentTabs active="podcast" membershipEnabled={membershipEnabled} />
      <PodcastManager
        initialShow={show ?? null}
        initialEpisodes={episodes ?? []}
        pillars={pillars ?? []}
        role={role}
        webBaseUrl={webBaseUrl}
        membershipEnabled={membershipEnabled}
      />
    </div>
  );
}
