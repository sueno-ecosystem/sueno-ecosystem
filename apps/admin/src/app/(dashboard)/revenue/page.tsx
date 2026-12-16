import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getMembershipEnabled } from "@/lib/settings";
import {
  RevenueDashboardClient,
  type RevenueOrderRow,
} from "@/components/revenue/RevenueDashboardClient";

export const dynamic = "force-dynamic";

export default async function RevenueOverviewPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  if (session.status !== "ok" || session.role !== "owner") {
    redirect("/");
  }

  const livemode = getAdminStripeLivemode();

  const [
    { data: storeOrders },
    { data: storeProducts },
    { data: subscriptions },
    { data: presales },
  ] = await Promise.all([
    supabase
      .from("store_orders")
      .select(
        "id, product_id, variant_title, email, quantity, amount, currency, status, fulfillment_status, return_status, created_at"
      )
      .eq("livemode", livemode)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("store_products").select("id, name").eq("livemode", livemode).limit(200),
    supabase.from("subscriptions").select("user_id, status"),
    supabase.from("presales").select("stripe_session_id, amount_cents"),
  ]);

  const productNameById = new Map((storeProducts ?? []).map((p) => [p.id, p.name]));

  const orders: RevenueOrderRow[] = (storeOrders ?? []).map((o) => ({
    id: o.id,
    product_id: o.product_id,
    product_name: (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto Galene",
    variant_title: o.variant_title,
    email: o.email ?? "",
    quantity: o.quantity,
    amount: o.amount,
    currency: o.currency,
    status: o.status,
    fulfillment_status: o.fulfillment_status,
    return_status: o.return_status,
    created_at: o.created_at,
  }));

  const activeMembersCount = (subscriptions ?? []).filter(
    (s) => s.status === "active" || s.status === "trialing"
  ).length;
  const sales = presales ?? [];
  const presaleTotalCents = sales.reduce((acc, p) => acc + p.amount_cents, 0);

  return (
    <RevenueDashboardClient
      orders={orders}
      livemode={livemode}
      presalesCount={sales.length}
      presaleTotalCents={presaleTotalCents}
      activeMembersCount={activeMembersCount}
      membershipEnabled={membershipEnabled}
    />
  );
}
