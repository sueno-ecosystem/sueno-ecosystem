import { notFound } from "next/navigation";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { isAdminStripeConfigured } from "@/lib/stripe";
import { StoreProductEditor } from "@/components/store-products/StoreProductEditor";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const session = await getAdminSession();
  if (session.status !== "ok" || (session.role !== "owner" && session.role !== "editor")) {
    notFound();
  }

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  const storeConfigured = isAdminStripeConfigured() && isServiceRoleConfigured();

  return (
    <StoreProductEditor
      initialProduct={null}
      initialPrices={[]}
      initialImages={[]}
      initialOptions={[]}
      initialVariants={[]}
      role={session.role}
      webBaseUrl={webBaseUrl}
      stripeConfigured={storeConfigured}
    />
  );
}
