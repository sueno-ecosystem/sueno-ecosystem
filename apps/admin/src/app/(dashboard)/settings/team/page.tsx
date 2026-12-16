import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { TeamManager, type PartnerCardItem } from "@/components/settings/TeamManager";

export const dynamic = "force-dynamic";

export default async function TeamSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [supabase, session, params] = await Promise.all([
    createClient(),
    getAdminSession(),
    searchParams,
  ]);
  if (session.status !== "ok") notFound();

  const canEdit = session.role === "owner" || session.role === "editor";
  const initialTab = params.tab === "aliados" ? "aliados" : "galene";

  const [{ data: admins }, { data: partners }, { data: products }, dealsResult] =
    await Promise.all([
      supabase.from("admins").select("*").order("created_at", { ascending: true }),
      supabase.from("partners").select("*").order("name", { ascending: true }),
      supabase.from("products").select("id, partner_id"),
      canEdit ? supabase.from("partner_deals").select("*") : Promise.resolve({ data: [] }),
    ]);

  const countByPartner = new Map<string, number>();
  for (const p of products ?? []) {
    countByPartner.set(p.partner_id, (countByPartner.get(p.partner_id) ?? 0) + 1);
  }
  const dealByPartner = new Map((dealsResult.data ?? []).map((d) => [d.partner_id, d]));

  const partnerItems: PartnerCardItem[] = (partners ?? []).map((p) => ({
    ...p,
    productCount: countByPartner.get(p.id) ?? 0,
    deal: dealByPartner.get(p.id) ?? null,
  }));

  return (
    <TeamManager
      initialAdmins={admins ?? []}
      initialPartners={partnerItems}
      currentUserId={session.userId}
      currentEmail={session.email}
      currentRole={session.role}
      initialTab={initialTab}
    />
  );
}
