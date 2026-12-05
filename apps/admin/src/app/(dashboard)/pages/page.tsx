import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { SitePagesManager } from "@/components/pages/SitePagesManager";

export const dynamic = "force-dynamic";

export default async function SitePagesPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  const role = session.status === "ok" ? session.role : "reviewer";

  const { data: rows } = await supabase
    .from("site_content")
    .select("*")
    .order("key", { ascending: true });

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <div className="space-y-4">
      <ContentTabs active="pages" membershipEnabled={membershipEnabled} />
      <SitePagesManager
        initialRows={rows ?? []}
        role={role}
        webBaseUrl={webBaseUrl}
      />
    </div>
  );
}
