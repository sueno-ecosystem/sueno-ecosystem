import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getEmailTemplates } from "@/lib/settings";
import {
  InventoryDashboardClient,
  type InventoryRow,
} from "@/components/inventory/InventoryDashboardClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const [supabase, session, emailTemplates] = await Promise.all([
    createClient(),
    getAdminSession(),
    getEmailTemplates(),
  ]);
  const livemode = getAdminStripeLivemode();
  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");

  const [{ data: products }, { data: variants }, { data: images }, { data: restocks }] =
    await Promise.all([
      supabase
        .from("store_products")
        .select("id, name, slug, type, status")
        .eq("livemode", livemode)
        .eq("type", "physical")
        .neq("status", "archived")
        .order("sort", { ascending: true })
        .limit(100),
      supabase
        .from("store_product_variants")
        .select(
          "id, product_id, title, sku, stock, track_inventory, allow_backorder, low_stock_threshold, active, position"
        )
        .eq("livemode", livemode)
        .eq("active", true)
        .order("position", { ascending: true })
        .limit(300),
      supabase
        .from("store_product_images")
        .select("product_id, r2_key, sort")
        .order("sort", { ascending: true })
        .limit(300),
      supabase
        .from("store_restock_requests")
        .select("variant_id, email")
        .eq("livemode", livemode)
        .is("notified_at", null)
        .limit(500),
    ]);

  const productMap = new Map((products ?? []).map((p) => [p.id, p]));
  const coverByProduct = new Map<string, string>();
  for (const img of images ?? []) {
    if (!coverByProduct.has(img.product_id)) {
      coverByProduct.set(img.product_id, img.r2_key);
    }
  }

  const emailsByVariant = new Map<string, string[]>();
  for (const r of restocks ?? []) {
    const arr = emailsByVariant.get(r.variant_id) ?? [];
    arr.push(r.email);
    emailsByVariant.set(r.variant_id, arr);
  }

  const rows: InventoryRow[] = [];
  for (const v of variants ?? []) {
    const prod = productMap.get(v.product_id);
    if (!prod) continue;
    rows.push({
      id: v.id,
      productId: prod.id,
      productName: prod.name,
      productSlug: prod.slug,
      productStatus: prod.status,
      coverKey: coverByProduct.get(prod.id) ?? null,
      variantTitle: v.title,
      sku: v.sku,
      stock: v.stock,
      trackInventory: v.track_inventory,
      allowBackorder: v.allow_backorder,
      lowStockThreshold: v.low_stock_threshold,
      waitlistEmails: emailsByVariant.get(v.id) ?? [],
    });
  }

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <InventoryDashboardClient
      initialRows={rows}
      restockTemplate={emailTemplates.restock}
      canEdit={canEdit}
      webBaseUrl={webBaseUrl}
    />
  );
}
