import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { ContentTabs } from "@/components/ContentTabs";
import { TestimonialsBuilder } from "@/components/testimonials/TestimonialsBuilder";

export const dynamic = "force-dynamic";

export default async function TestimonialsPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);

  const { data: testimonials } = await supabase
    .from("testimonials")
    .select("*")
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(100);

  const role = session.status === "ok" ? session.role : "reviewer";
  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <div className="space-y-4">
      <ContentTabs active="testimonials" membershipEnabled={membershipEnabled} />
      <TestimonialsBuilder
        initialTestimonials={testimonials ?? []}
        role={role}
        webBaseUrl={webBaseUrl}
      />
    </div>
  );
}
