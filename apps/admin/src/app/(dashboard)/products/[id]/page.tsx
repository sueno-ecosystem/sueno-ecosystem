import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode, isAdminStripeConfigured } from "@/lib/stripe";
import { StoreProductEditor } from "@/components/store-products/StoreProductEditor";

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
  const [{ data: product }, { data: prices }, { data: images }] = await Promise.all([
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
      .limit(50),
    supabase
      .from("store_product_images")
      .select("*")
      .eq("product_id", id)
      .order("sort", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(50),
  ]);

  if (!product) notFound();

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
      role={session.role}
      webBaseUrl={webBaseUrl}
      stripeConfigured={storeConfigured}
    />
  );
}
