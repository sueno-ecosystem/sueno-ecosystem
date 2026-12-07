import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { isAdminStripeConfigured } from "@/lib/stripe";
import { NewProductClient } from "@/components/store-products/NewProductClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const [supabase, session] = await Promise.all([createClient(), getAdminSession()]);
  if (session.status !== "ok" || (session.role !== "owner" && session.role !== "editor")) {
    notFound();
  }

  const [{ data: partners }, { data: pillars }] = await Promise.all([
    supabase.from("partners").select("*").order("name", { ascending: true }),
    supabase.from("pillars").select("*").order("sort", { ascending: true }),
  ]);

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  const storeConfigured = isAdminStripeConfigured() && isServiceRoleConfigured();

  return (
    <NewProductClient
      partners={partners ?? []}
      pillars={pillars ?? []}
      role={session.role}
      webBaseUrl={webBaseUrl}
      stripeConfigured={storeConfigured}
    />
  );
}
