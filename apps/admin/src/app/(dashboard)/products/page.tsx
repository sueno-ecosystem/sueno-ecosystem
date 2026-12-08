import { createClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode, isAdminStripeConfigured } from "@/lib/stripe";
import type { StoreProductWithMeta } from "@/components/store-products/StoreProductsTable";
import { UnifiedProductsTable } from "@/components/store-products/UnifiedProductsTable";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const [supabase, session, params] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
  ]);

  const storeConfigured = isAdminStripeConfigured() && isServiceRoleConfigured();
  const livemode = getAdminStripeLivemode();

  const [
    { data: storeProducts },
    { data: prices },
    { data: images },
    { data: variants },
    { data: partnerProducts },
    { data: partners },
    { data: pillars },
    { data: bundles },
    { data: bundleItems },
  ] = await Promise.all([
    supabase
      .from("store_products")
      .select("*")
      .eq("livemode", livemode)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("store_product_prices")
      .select("*")
      .eq("livemode", livemode)
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("store_product_images")
      .select("*")
      .order("sort", { ascending: true })
      .limit(500),
    supabase
      .from("store_product_variants")
      .select("product_id, stock, track_inventory, allow_backorder, low_stock_threshold, active")
      .eq("livemode", livemode)
      .eq("active", true)
      .limit(1000),
    supabase
      .from("products")
      .select("*")
      .order("sort", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("partners").select("*").order("name", { ascending: true }),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
    supabase
      .from("bundles")
      .select("*")
      .order("sort", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("bundle_items").select("bundle_id").limit(500),
  ]);

  const bundleItemCounts = new Map<string, number>();
  for (const bi of bundleItems ?? []) {
    bundleItemCounts.set(bi.bundle_id, (bundleItemCounts.get(bi.bundle_id) ?? 0) + 1);
  }
  const enrichedBundles = (bundles ?? []).map((b) => ({
    ...b,
    itemCount: bundleItemCounts.get(b.id) ?? 0,
  }));

  const pricesByProduct = new Map<string, NonNullable<typeof prices>>();
  for (const pr of prices ?? []) {
    const arr = pricesByProduct.get(pr.product_id) ?? [];
    arr.push(pr);
    pricesByProduct.set(pr.product_id, arr);
  }

  const primaryImageByProduct = new Map<string, string>();
  for (const img of images ?? []) {
    if (!primaryImageByProduct.has(img.product_id)) {
      primaryImageByProduct.set(img.product_id, img.r2_key);
    }
  }

  const variantSummaryByProduct = new Map<
    string,
    NonNullable<StoreProductWithMeta["variantSummary"]>
  >();
  for (const v of variants ?? []) {
    const cur = variantSummaryByProduct.get(v.product_id) ?? {
      activeCount: 0,
      totalStock: 0,
      trackedCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      backorderPending: 0,
    };
    cur.activeCount += 1;
    if (v.track_inventory) {
      cur.trackedCount += 1;
      cur.totalStock += Math.max(0, v.stock);
      if (v.stock < 0) {
        cur.backorderPending += Math.abs(v.stock);
      } else if (v.stock === 0 && !v.allow_backorder) {
        cur.outOfStockCount += 1;
      } else if (v.stock <= v.low_stock_threshold) {
        cur.lowStockCount += 1;
      }
    }
    variantSummaryByProduct.set(v.product_id, cur);
  }

  const enrichedStore: StoreProductWithMeta[] = (storeProducts ?? []).map((p) => ({
    ...p,
    activePrices: pricesByProduct.get(p.id) ?? [],
    primaryImageKey: primaryImageByProduct.get(p.id) ?? null,
    variantSummary: variantSummaryByProduct.get(p.id),
  }));

  const role = session.status === "ok" ? session.role : "reviewer";
  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  return (
    <UnifiedProductsTable
      initialStoreProducts={enrichedStore}
      initialPartnerProducts={partnerProducts ?? []}
      initialBundles={enrichedBundles}
      partners={partners ?? []}
      pillars={pillars ?? []}
      role={role}
      webBaseUrl={webBaseUrl}
      storeConfigured={storeConfigured}
      livemode={livemode}
      openNewOnMount={params.new === "1"}
    />
  );
}
