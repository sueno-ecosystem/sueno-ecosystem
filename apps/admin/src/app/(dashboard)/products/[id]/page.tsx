import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode, isAdminStripeConfigured } from "@/lib/stripe";
import { StoreProductEditor } from "@/components/store-products/StoreProductEditor";
import type { OptionWithValues } from "@/components/store-products/VariantsTab";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, supabase, session] = await Promise.all([
    params,
    createClient(),
    getAdminSession(),
  ]);

  if (session.status !== "ok") notFound();

  const livemode = getAdminStripeLivemode();
  const [
    { data: product },
    { data: prices },
    { data: images },
    { data: variants },
    { data: rawOptions },
  ] = await Promise.all([
    supabase
      .from("store_products")
      .select("*")
      .eq("id", id)
      .eq("livemode", livemode)
      .single(),
    supabase
      .from("store_product_prices")
      .select("*")
      .eq("product_id", id)
      .eq("livemode", livemode)
      .order("active", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("store_product_images")
      .select("*")
      .eq("product_id", id)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(50),
    supabase
      .from("store_product_variants")
      .select("*")
      .eq("product_id", id)
      .eq("livemode", livemode)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("store_product_options")
      .select("id, name, position, store_product_option_values(value, swatch_hex, position)")
      .eq("product_id", id)
      .order("position", { ascending: true }),
  ]);

  if (!product) notFound();

  type RawOption = {
    id: string;
    name: string;
    position: number;
    store_product_option_values: Array<{
      value: string;
      swatch_hex: string | null;
      position: number;
    }> | null;
  };

  const options: OptionWithValues[] = ((rawOptions ?? []) as unknown as RawOption[]).map((o) => ({
    id: o.id,
    name: o.name,
    values: [...(o.store_product_option_values ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((v) => ({ value: v.value, swatch_hex: v.swatch_hex })),
  }));

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  const storeConfigured = isAdminStripeConfigured() && isServiceRoleConfigured();

  return (
    <StoreProductEditor
      initialProduct={product}
      initialPrices={prices ?? []}
      initialImages={images ?? []}
      initialOptions={options}
      initialVariants={variants ?? []}
      role={session.role}
      webBaseUrl={webBaseUrl}
      stripeConfigured={storeConfigured}
    />
  );
}
