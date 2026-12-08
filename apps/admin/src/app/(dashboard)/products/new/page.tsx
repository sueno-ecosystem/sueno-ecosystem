import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import { isAdminStripeConfigured } from "@/lib/stripe";
import { NewProductClient } from "@/components/store-products/NewProductClient";

export const dynamic = "force-dynamic";

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [supabase, session, sp] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
  ]);
  if (session.status !== "ok" || (session.role !== "owner" && session.role !== "editor")) {
    notFound();
  }

  const [{ data: partners }, { data: pillars }, { data: allProducts }, { data: triggerTags }] =
    await Promise.all([
      supabase.from("partners").select("*").order("name", { ascending: true }),
      supabase.from("pillars").select("*").order("sort", { ascending: true }),
      supabase.from("products").select("*").order("name", { ascending: true }),
      supabase.from("trigger_tags").select("*").order("sort", { ascending: true }),
    ]);

  const webBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_WEB_URL ||
    "https://galenerituals.com";

  const storeConfigured = isAdminStripeConfigured() && isServiceRoleConfigured();
  const initialSource =
    sp.type === "partner" || sp.type === "bundle" ? sp.type : "galene";

  return (
    <NewProductClient
      partners={partners ?? []}
      pillars={pillars ?? []}
      allProducts={allProducts ?? []}
      triggerTags={triggerTags ?? []}
      role={session.role}
      webBaseUrl={webBaseUrl}
      stripeConfigured={storeConfigured}
      initialSource={initialSource}
    />
  );
}
