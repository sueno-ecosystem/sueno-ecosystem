import { createClient } from "@supabase/supabase-js";
import type { Database } from "@galene/shared";

export type StoreProduct = Database["public"]["Tables"]["store_products"]["Row"];
export type StorePrice = Database["public"]["Tables"]["store_product_prices"]["Row"];
export type StoreImage = Database["public"]["Tables"]["store_product_images"]["Row"];
export type StoreOption = Database["public"]["Tables"]["store_product_options"]["Row"];
export type StoreOptionValue = Database["public"]["Tables"]["store_product_option_values"]["Row"];
export type StoreVariant = Database["public"]["Tables"]["store_product_variants"]["Row"];
export type PartnerProduct = Database["public"]["Tables"]["products"]["Row"];
export type StoreBundle = Database["public"]["Tables"]["bundles"]["Row"];
export type StoreBundleItem = Database["public"]["Tables"]["bundle_items"]["Row"];

export interface GaleneOptionWithValues extends StoreOption {
  values: StoreOptionValue[];
}

export interface GaleneVariantWithDetails extends StoreVariant {
  optionValueIds: string[];
  prices: StorePrice[];
}

export interface GaleneCatalogItem {
  kind: "galene";
  product: StoreProduct;
  prices: StorePrice[];
  images: StoreImage[];
  options: GaleneOptionWithValues[];
  variants: GaleneVariantWithDetails[];
  colorSwatches: string[];
}

export interface PartnerCatalogItem {
  kind: "partner";
  product: PartnerProduct;
  partnerName: string;
}

export interface BundleCatalogItem {
  kind: "bundle";
  bundle: StoreBundle;
  items: Array<{
    quantity: number;
    product: PartnerProduct;
  }>;
}

export type CatalogItem = GaleneCatalogItem | PartnerCatalogItem | BundleCatalogItem;

export function isStoreEnabled(): boolean {
  const flag = process.env.STORE_ENABLED?.trim().toLowerCase();
  return flag === "1" || flag === "true";
}

export function isWebStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function getWebStripeLivemode(): boolean {
  const key = process.env.STRIPE_SECRET_KEY?.trim() ?? "";
  return key.startsWith("sk_live_") || key.startsWith("rk_live_");
}

export function publicMediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = (
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "https://media.galenesleep.com"
  ).replace(/\/+$/, "");
  return `${base}/${key.replace(/^\/+/, "")}`;
}

export function formatMinorPrice(amount: number, currency: string): string {
  const cur = currency.toLowerCase();
  const major = amount / 100;
  if (cur === "cop") {
    return `COP $${Math.round(major).toLocaleString("en-US")}`;
  }
  return `$${major.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

/**
 * Computes the display price label for a Galene product card.
 * Shows "Desde $X" when active variants have different prices in the primary currency.
 */
export function formatGaleneCardPrice(
  prices: StorePrice[],
  preferredCurrency = "usd"
): { label: string; sortAmount: number } {
  if (prices.length === 0) {
    return { label: "[$__]", sortAmount: Number.MAX_SAFE_INTEGER };
  }
  const preferred = prices.filter((p) => p.currency.toLowerCase() === preferredCurrency);
  const pool = preferred.length > 0 ? preferred : prices;
  const currency = pool[0].currency;
  const sameCurrency = pool.filter((p) => p.currency === currency);
  const amounts = sameCurrency.map((p) => p.amount);
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const formatted = formatMinorPrice(min, currency);
  return {
    label: max > min ? `Desde ${formatted}` : formatted,
    sortAmount: min,
  };
}

function extractColorSwatches(options: GaleneOptionWithValues[]): string[] {
  const hexes: string[] = [];
  for (const opt of options) {
    for (const val of opt.values) {
      if (val.swatch_hex && !hexes.includes(val.swatch_hex)) {
        hexes.push(val.swatch_hex);
      }
    }
  }
  return hexes;
}

export function isSafeExternalUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function createPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  return createClient<Database>(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function fetchStoreCatalog(): Promise<CatalogItem[]> {
  const supabase = createPublicSupabase();
  if (!supabase) return [];

  const livemode = getWebStripeLivemode();

  const [
    { data: storeProducts },
    { data: prices },
    { data: images },
    { data: options },
    { data: optionValues },
    { data: variants },
    { data: variantValues },
    { data: partnerProducts },
    { data: partners },
    { data: bundles },
    { data: bundleItems },
  ] = await Promise.all([
    supabase
      .from("store_products")
      .select("*")
      .eq("status", "active")
      .eq("livemode", livemode)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("store_product_prices")
      .select("*")
      .eq("active", true)
      .eq("livemode", livemode)
      .not("variant_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("store_product_images")
      .select("*")
      .order("sort", { ascending: true })
      .limit(500),
    supabase
      .from("store_product_options")
      .select("*")
      .order("position", { ascending: true })
      .limit(300),
    supabase
      .from("store_product_option_values")
      .select("*")
      .order("position", { ascending: true })
      .limit(1000),
    supabase
      .from("store_product_variants")
      .select("*")
      .eq("active", true)
      .eq("livemode", livemode)
      .order("position", { ascending: true })
      .limit(1000),
    supabase.from("store_product_variant_values").select("*").limit(2000),
    supabase
      .from("products")
      .select("*")
      .eq("status", "published")
      .order("sort", { ascending: true })
      .limit(100),
    supabase.from("partners").select("id, name").eq("status", "active").limit(100),
    supabase
      .from("bundles")
      .select("*")
      .eq("status", "published")
      .order("sort", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(50),
    supabase
      .from("bundle_items")
      .select("*")
      .order("sort", { ascending: true })
      .limit(500),
  ]);

  const pricesByProd = new Map<string, StorePrice[]>();
  const pricesByVariant = new Map<string, StorePrice[]>();
  for (const pr of prices ?? []) {
    const arr = pricesByProd.get(pr.product_id) ?? [];
    arr.push(pr);
    pricesByProd.set(pr.product_id, arr);
    if (pr.variant_id) {
      const varr = pricesByVariant.get(pr.variant_id) ?? [];
      varr.push(pr);
      pricesByVariant.set(pr.variant_id, varr);
    }
  }

  const imagesByProd = new Map<string, StoreImage[]>();
  for (const img of images ?? []) {
    const arr = imagesByProd.get(img.product_id) ?? [];
    arr.push(img);
    imagesByProd.set(img.product_id, arr);
  }

  const valuesByOption = new Map<string, StoreOptionValue[]>();
  for (const val of optionValues ?? []) {
    const arr = valuesByOption.get(val.option_id) ?? [];
    arr.push(val);
    valuesByOption.set(val.option_id, arr);
  }

  const optionsByProd = new Map<string, GaleneOptionWithValues[]>();
  for (const opt of options ?? []) {
    const arr = optionsByProd.get(opt.product_id) ?? [];
    arr.push({ ...opt, values: valuesByOption.get(opt.id) ?? [] });
    optionsByProd.set(opt.product_id, arr);
  }

  const valueIdsByVariant = new Map<string, string[]>();
  for (const vv of variantValues ?? []) {
    const arr = valueIdsByVariant.get(vv.variant_id) ?? [];
    arr.push(vv.option_value_id);
    valueIdsByVariant.set(vv.variant_id, arr);
  }

  const variantsByProd = new Map<string, GaleneVariantWithDetails[]>();
  for (const v of variants ?? []) {
    const arr = variantsByProd.get(v.product_id) ?? [];
    arr.push({
      ...v,
      optionValueIds: valueIdsByVariant.get(v.id) ?? [],
      prices: pricesByVariant.get(v.id) ?? [],
    });
    variantsByProd.set(v.product_id, arr);
  }

  const partnerMap = new Map((partners ?? []).map((p) => [p.id, p.name]));

  const galeneItems: GaleneCatalogItem[] = (storeProducts ?? [])
    .map((product) => {
      const prodOptions = optionsByProd.get(product.id) ?? [];
      const prodVariants = (variantsByProd.get(product.id) ?? []).filter(
        (v) => v.prices.length > 0
      );
      const activeVariantIds = new Set(prodVariants.map((v) => v.id));
      const activePrices = (pricesByProd.get(product.id) ?? []).filter(
        (p) => p.variant_id !== null && activeVariantIds.has(p.variant_id)
      );
      return {
        kind: "galene" as const,
        product,
        prices: activePrices,
        images: imagesByProd.get(product.id) ?? [],
        options: prodOptions,
        variants: prodVariants,
        colorSwatches: extractColorSwatches(prodOptions),
      };
    })
    .filter((item) => item.variants.length > 0 && item.prices.length > 0);

  const partnerItems: PartnerCatalogItem[] = (partnerProducts ?? [])
    .filter((p) => isSafeExternalUrl(p.url))
    .map((product) => ({
      kind: "partner" as const,
      product,
      partnerName: partnerMap.get(product.partner_id) ?? "Partner",
    }));

  const partnerProductMap = new Map((partnerProducts ?? []).map((p) => [p.id, p]));
  const itemsByBundle = new Map<string, Array<{ quantity: number; product: PartnerProduct }>>();
  for (const bi of bundleItems ?? []) {
    const prod = partnerProductMap.get(bi.product_id);
    if (!prod) continue;
    const arr = itemsByBundle.get(bi.bundle_id) ?? [];
    arr.push({ quantity: bi.quantity, product: prod });
    itemsByBundle.set(bi.bundle_id, arr);
  }

  const bundleCatalogItems: BundleCatalogItem[] = (bundles ?? []).map((bundle) => ({
    kind: "bundle" as const,
    bundle,
    items: itemsByBundle.get(bundle.id) ?? [],
  }));

  return [...galeneItems, ...bundleCatalogItems, ...partnerItems];
}

export async function fetchStoreItemBySlug(slug: string): Promise<CatalogItem | null> {
  const supabase = createPublicSupabase();
  if (!supabase) return null;

  const livemode = getWebStripeLivemode();

  const { data: storeProduct } = await supabase
    .from("store_products")
    .select("*")
    .eq("slug", slug)
    .eq("status", "active")
    .eq("livemode", livemode)
    .maybeSingle();

  if (storeProduct) {
    const [
      { data: prices },
      { data: images },
      { data: options },
      { data: variants },
    ] = await Promise.all([
      supabase
        .from("store_product_prices")
        .select("*")
        .eq("product_id", storeProduct.id)
        .eq("active", true)
        .eq("livemode", livemode)
        .not("variant_id", "is", null)
        .order("currency", { ascending: true })
        .limit(200),
      supabase
        .from("store_product_images")
        .select("*")
        .eq("product_id", storeProduct.id)
        .order("sort", { ascending: true })
        .limit(30),
      supabase
        .from("store_product_options")
        .select("*")
        .eq("product_id", storeProduct.id)
        .order("position", { ascending: true })
        .limit(10),
      supabase
        .from("store_product_variants")
        .select("*")
        .eq("product_id", storeProduct.id)
        .eq("active", true)
        .eq("livemode", livemode)
        .order("position", { ascending: true })
        .limit(100),
    ]);

    const optionIds = (options ?? []).map((o) => o.id);
    const variantIds = (variants ?? []).map((v) => v.id);

    const [{ data: optionValues }, { data: variantValues }] = await Promise.all([
      optionIds.length > 0
        ? supabase
            .from("store_product_option_values")
            .select("*")
            .in("option_id", optionIds)
            .order("position", { ascending: true })
            .limit(200)
        : Promise.resolve({ data: [] as StoreOptionValue[] }),
      variantIds.length > 0
        ? supabase
            .from("store_product_variant_values")
            .select("*")
            .in("variant_id", variantIds)
            .limit(500)
        : Promise.resolve({ data: [] as Array<{ variant_id: string; option_value_id: string }> }),
    ]);

    const valuesByOption = new Map<string, StoreOptionValue[]>();
    for (const val of optionValues ?? []) {
      const arr = valuesByOption.get(val.option_id) ?? [];
      arr.push(val);
      valuesByOption.set(val.option_id, arr);
    }

    const prodOptions: GaleneOptionWithValues[] = (options ?? []).map((opt) => ({
      ...opt,
      values: valuesByOption.get(opt.id) ?? [],
    }));

    const valueIdsByVariant = new Map<string, string[]>();
    for (const vv of variantValues ?? []) {
      const arr = valueIdsByVariant.get(vv.variant_id) ?? [];
      arr.push(vv.option_value_id);
      valueIdsByVariant.set(vv.variant_id, arr);
    }

    const pricesByVariant = new Map<string, StorePrice[]>();
    for (const pr of prices ?? []) {
      if (!pr.variant_id) continue;
      const arr = pricesByVariant.get(pr.variant_id) ?? [];
      arr.push(pr);
      pricesByVariant.set(pr.variant_id, arr);
    }

    const prodVariants: GaleneVariantWithDetails[] = (variants ?? [])
      .map((v) => ({
        ...v,
        optionValueIds: valueIdsByVariant.get(v.id) ?? [],
        prices: pricesByVariant.get(v.id) ?? [],
      }))
      .filter((v) => v.prices.length > 0);

    const activeVariantIds = new Set(prodVariants.map((v) => v.id));
    const activePrices = (prices ?? []).filter(
      (p) => p.variant_id !== null && activeVariantIds.has(p.variant_id)
    );

    if (prodVariants.length === 0 || activePrices.length === 0) return null;

    return {
      kind: "galene",
      product: storeProduct,
      prices: activePrices,
      images: images ?? [],
      options: prodOptions,
      variants: prodVariants,
      colorSwatches: extractColorSwatches(prodOptions),
    };
  }

  const { data: partnerProduct } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (partnerProduct && isSafeExternalUrl(partnerProduct.url)) {
    const { data: partner } = await supabase
      .from("partners")
      .select("name")
      .eq("id", partnerProduct.partner_id)
      .eq("status", "active")
      .maybeSingle();

    return {
      kind: "partner",
      product: partnerProduct,
      partnerName: partner?.name ?? "Partner",
    };
  }

  const { data: bundle } = await supabase
    .from("bundles")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!bundle) return null;

  const { data: rawItems } = await supabase
    .from("bundle_items")
    .select("*")
    .eq("bundle_id", bundle.id)
    .order("sort", { ascending: true })
    .limit(50);

  const itemProductIds = (rawItems ?? []).map((i) => i.product_id);
  const { data: bundleProducts } =
    itemProductIds.length > 0
      ? await supabase
          .from("products")
          .select("*")
          .in("id", itemProductIds)
          .limit(50)
      : { data: [] as PartnerProduct[] };

  const bProdMap = new Map((bundleProducts ?? []).map((p) => [p.id, p]));
  const resolvedItems = (rawItems ?? [])
    .map((ri) => {
      const p = bProdMap.get(ri.product_id);
      return p ? { quantity: ri.quantity, product: p } : null;
    })
    .filter((x): x is { quantity: number; product: PartnerProduct } => Boolean(x));

  return {
    kind: "bundle",
    bundle,
    items: resolvedItems,
  };
}
