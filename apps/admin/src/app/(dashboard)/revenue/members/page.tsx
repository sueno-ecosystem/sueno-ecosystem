import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { MembersTable } from "@/components/revenue/MembersTable";

const PAGE_SIZE = 100;

export default async function RevenueMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ page: pageParam }, supabase, session] = await Promise.all([
    searchParams,
    createClient(),
    getAdminSession(),
  ]);
  if (session.status !== "ok" || session.role !== "owner") {
    redirect("/");
  }

  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const [{ data: subscriptions }, { data: events }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select(
        "user_id, provider, status, current_period_end, cancel_at_period_end, provider_customer_id, provider_subscription_id, price_id, updated_at"
      )
      .order("updated_at", { ascending: false })
      .range(from, to),
    supabase.from("stripe_events").select("id").limit(1),
  ]);

  return (
    <MembersTable
      subscriptions={subscriptions ?? []}
      hasWebhookEvents={(events ?? []).length > 0}
    />
  );
}
