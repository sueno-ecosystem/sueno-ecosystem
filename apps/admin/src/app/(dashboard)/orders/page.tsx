import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getEmailTemplates } from "@/lib/settings";
import {
  OrdersDashboardClient,
  type OrderItem,
} from "@/components/orders/OrdersDashboardClient";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const [supabase, session, emailTemplates] = await Promise.all([
    createClient(),
    getAdminSession(),
    getEmailTemplates(),
  ]);
  const livemode = getAdminStripeLivemode();
  const isOwner = session.status === "ok" && session.role === "owner";
  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");

  const [{ data: orders }, { data: products }] = await Promise.all([
    supabase
      .from("store_orders")
      .select(
        "id, product_id, variant_title, email, quantity, amount, currency, status, fulfillment_status, carrier, tracking_number, shipped_at, delivered_at, internal_notes, shipping, needs_manual_review, review_reason, return_status, return_reason, returned_at, created_at"
      )
      .eq("livemode", livemode)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("store_products").select("id, name").eq("livemode", livemode).limit(100),
  ]);

  const productNameById: Record<string, string> = {};
  for (const p of products ?? []) {
    productNameById[p.id] = p.name;
  }

  return (
    <OrdersDashboardClient
      initialOrders={(orders ?? []) as OrderItem[]}
      productNameById={productNameById}
      emailTemplates={emailTemplates}
      canEdit={canEdit}
      isOwner={isOwner}
    />
  );
}
