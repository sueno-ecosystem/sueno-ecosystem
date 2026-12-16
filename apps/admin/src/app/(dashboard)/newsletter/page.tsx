import { getAdminSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getEmailConfig, getMembershipEnabled } from "@/lib/settings";
import { isResendConfigured } from "@/lib/resend";
import { NewsletterComposerClient } from "@/components/newsletter/NewsletterComposerClient";
import type { NewsletterHistoryEntry } from "@/app/api/newsletter/route";

export const dynamic = "force-dynamic";

export default async function NewsletterPage({
  searchParams,
}: {
  searchParams: Promise<{ audience?: string }>;
}) {
  const sp = await searchParams;
  const initialAudience =
    sp.audience === "buyers" || sp.audience === "all" ? sp.audience : "waitlist";

  const [session, { templates, sender }, membershipEnabled] = await Promise.all([
    getAdminSession(),
    getEmailConfig(),
    getMembershipEnabled(),
  ]);

  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");
  const adminEmail = session.status === "ok" ? session.email : null;

  const service = createServiceClient();
  const supabase = await createClient();
  const livemode = getAdminStripeLivemode();

  const [{ data: waitlistRows }, { data: orderRows }, { data: histRow }, { data: recentPosts }] =
    await Promise.all([
      service
        .from("waitlist")
        .select("email")
        .order("created_at", { ascending: false })
        .limit(500),
      service
        .from("store_orders")
        .select("email")
        .eq("livemode", livemode)
        .eq("status", "paid")
        .order("created_at", { ascending: false })
        .limit(500),
      service
        .from("app_settings")
        .select("value")
        .eq("key", "newsletter_history")
        .maybeSingle(),
      supabase
        .from("posts")
        .select("id, title, title_es, slug, status")
        .order("updated_at", { ascending: false })
        .limit(12),
    ]);

  const waitlistEmails = Array.from(
    new Set(
      (waitlistRows ?? [])
        .map((r) => r.email?.trim().toLowerCase())
        .filter((e): e is string => Boolean(e))
    )
  );
  const buyerEmails = Array.from(
    new Set(
      (orderRows ?? [])
        .map((r) => r.email?.trim().toLowerCase())
        .filter((e): e is string => Boolean(e))
    )
  );

  const initialHistory: NewsletterHistoryEntry[] = Array.isArray(histRow?.value)
    ? (histRow.value as unknown as NewsletterHistoryEntry[])
    : [];

  return (
    <NewsletterComposerClient
      initialSubject={templates.waitlist.subject}
      initialBlocks={templates.waitlist.blocks}
      initialAudience={initialAudience}
      waitlistEmails={waitlistEmails}
      buyerEmails={buyerEmails}
      initialHistory={initialHistory}
      resendConfigured={isResendConfigured()}
      canEdit={canEdit}
      membershipEnabled={membershipEnabled}
      adminEmail={adminEmail}
      senderName={sender.name}
      recentPosts={recentPosts ?? []}
    />
  );
}
