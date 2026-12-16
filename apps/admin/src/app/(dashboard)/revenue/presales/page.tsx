import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { PresalesTable } from "@/components/revenue/PresalesTable";

const PAGE_SIZE = 100;

export default async function RevenuePresalesPage({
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

  const [{ data: presales }, { data: events }] = await Promise.all([
    supabase
      .from("presales")
      .select(
        "stripe_session_id, email, amount_cents, utm, claimed_by, claimed_at, created_at, access_until, disputed_at, refunded_at, stripe_payment_intent_id"
      )
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase.from("stripe_events").select("id").limit(1),
  ]);

  return (
    <PresalesTable
      presales={presales ?? []}
      hasWebhookEvents={(events ?? []).length > 0}
    />
  );
}
