import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { TopicsManager } from "@/components/topics/TopicsManager";

export const dynamic = "force-dynamic";

export default async function TopicsPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  const role = session.status === "ok" ? session.role : "reviewer";

  const [{ data: pillars }, { data: tags }] = await Promise.all([
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase.from("trigger_tags").select("*").order("sort", { ascending: true }),
  ]);

  return (
    <div className="space-y-4">
      <ContentTabs active="topics" membershipEnabled={membershipEnabled} />
      <TopicsManager
        initialPillars={pillars ?? []}
        initialTags={tags ?? []}
        role={role}
      />
    </div>
  );
}
