import { createClient } from "@supabase/supabase-js";
import type { Database } from "@galene/shared";

export type StoreProduct = Database["public"]["Tables"]["store_products"]["Row"];
export type StorePrice = Database["public"]["Tables"]["store_product_prices"]["Row"];
export type StoreImage = Database["public"]["Tables"]["store_product_images"]["Row"];
export type PartnerProduct = Database["public"]["Tables"]["products"]["Row"];

export interface GaleneCatalogItem {
  kind: "galene";
  product: StoreProduct;
  prices: StorePrice[];
  images: StoreImage[];
}

export interface PartnerCatalogItem {
  kind: "partner";
  product: PartnerProduct;
  partnerName: string;
}

export type CatalogItem = GaleneCatalogItem | PartnerCatalogItem;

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
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "https://media.galenerituals.com"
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
    { data: partnerProducts },
    { data: partners },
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
      .eq("status", "published")
      .order("sort", { ascending: true })
      .limit(100),
    supabase.from("partners").select("id, name").eq("status", "active").limit(100),
  ]);

  const pricesByProd = new Map<string, StorePrice[]>();
  for (const pr of prices ?? []) {
    const arr = pricesByProd.get(pr.product_id) ?? [];
    arr.push(pr);
    pricesByProd.set(pr.product_id, arr);
  }

  const imagesByProd = new Map<string, StoreImage[]>();
  for (const img of images ?? []) {
    const arr = imagesByProd.get(img.product_id) ?? [];
    arr.push(img);
    imagesByProd.set(img.product_id, arr);
  }

  const partnerMap = new Map((partners ?? []).map((p) => [p.id, p.name]));

  const galeneItems: GaleneCatalogItem[] = (storeProducts ?? [])
    .map((product) => ({
      kind: "galene" as const,
      product,
      prices: pricesByProd.get(product.id) ?? [],
      images: imagesByProd.get(product.id) ?? [],
    }))
    .filter((item) => item.prices.length > 0);

  const partnerItems: PartnerCatalogItem[] = (partnerProducts ?? [])
    .filter((p) => isSafeExternalUrl(p.url))
    .map((product) => ({
      kind: "partner" as const,
      product,
      partnerName: partnerMap.get(product.partner_id) ?? "Partner",
    }));

  return [...galeneItems, ...partnerItems];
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
    const [{ data: prices }, { data: images }] = await Promise.all([
      supabase
        .from("store_product_prices")
        .select("*")
        .eq("product_id", storeProduct.id)
        .eq("active", true)
        .eq("livemode", livemode)
        .order("currency", { ascending: true })
        .limit(10),
      supabase
        .from("store_product_images")
        .select("*")
        .eq("product_id", storeProduct.id)
        .order("sort", { ascending: true })
        .limit(20),
    ]);

    if (!prices || prices.length === 0) return null;

    return {
      kind: "galene",
      product: storeProduct,
      prices,
      images: images ?? [],
    };
  }

  const { data: partnerProduct } = await supabase
    .from("products")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!partnerProduct || !isSafeExternalUrl(partnerProduct.url)) return null;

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
