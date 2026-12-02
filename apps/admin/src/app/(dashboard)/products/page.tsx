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
    { data: partnerProducts },
    { data: partners },
    { data: pillars },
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
      .limit(200),
    supabase
      .from("store_product_images")
      .select("*")
      .order("sort", { ascending: true })
      .limit(500),
    supabase
      .from("products")
      .select("*")
      .order("sort", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(100),
    supabase.from("partners").select("*").order("name", { ascending: true }),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
  ]);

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

  const enrichedStore: StoreProductWithMeta[] = (storeProducts ?? []).map((p) => ({
    ...p,
    activePrices: pricesByProduct.get(p.id) ?? [],
    primaryImageKey: primaryImageByProduct.get(p.id) ?? null,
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
