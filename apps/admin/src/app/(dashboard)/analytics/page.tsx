import type { Json } from "@galene/shared";
import { createClient } from "@/lib/supabase/server";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { fetchPostHogAnalytics } from "@/lib/posthog";
import {
  AnalyticsDashboardClient,
  type AttributionRow,
} from "@/components/analytics/AnalyticsDashboardClient";

export const dynamic = "force-dynamic";

function readUtm(utm: Json | null, key: string): string {
  if (!utm || typeof utm !== "object" || Array.isArray(utm)) return "";
  const val = (utm as Record<string, unknown>)[key];
  return typeof val === "string" ? val.trim() : "";
}

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const livemode = getAdminStripeLivemode();

  const now = new Date().getTime();
  const sevenDaysIso = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const thirtyDaysIso = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    posthog,
    { data: waitlistRows },
    { data: orderRows },
    { count: partnerClicks30d },
  ] = await Promise.all([
    fetchPostHogAnalytics(),
    supabase
      .from("waitlist")
      .select("id, utm, created_at")
      .gte("created_at", thirtyDaysIso)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("store_orders")
      .select("id, status, created_at")
      .eq("livemode", livemode)
      .eq("status", "paid")
      .gte("created_at", thirtyDaysIso)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("outbound_clicks")
      .select("id", { count: "exact", head: true })
      .gte("created_at", thirtyDaysIso),
  ]);

  const wRows = waitlistRows ?? [];
  const oRows = orderRows ?? [];

  const waitlist7d = wRows.filter((w) => w.created_at >= sevenDaysIso).length;
  const waitlist30d = wRows.length;
  const orders7d = oRows.filter((o) => o.created_at >= sevenDaysIso).length;
  const orders30d = oRows.length;

  // Build UTM attribution table from waitlist signups
  const attrMap = new Map<string, AttributionRow>();
  for (const w of wRows) {
    const channel = readUtm(w.utm, "utm_source") || "Directo";
    const campaign = readUtm(w.utm, "utm_content") || "(sin etiqueta)";
    const key = `${channel}::${campaign}`;
    const existing = attrMap.get(key) ?? { channel, campaign, waitlist: 0, orders: 0 };
    existing.waitlist += 1;
    attrMap.set(key, existing);
  }
  const attribution = Array.from(attrMap.values()).sort((a, b) => b.waitlist - a.waitlist);

  const defaultSiteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <AnalyticsDashboardClient
      posthog={posthog}
      posthogDashboardUrl={process.env.NEXT_PUBLIC_POSTHOG_DASHBOARD_URL || null}
      defaultSiteUrl={defaultSiteUrl}
      waitlist7d={waitlist7d}
      waitlist30d={waitlist30d}
      orders7d={orders7d}
      orders30d={orders30d}
      partnerClicks30d={partnerClicks30d ?? 0}
      attribution={attribution}
    />
  );
}
