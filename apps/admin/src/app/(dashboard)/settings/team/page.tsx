import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient, isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminSession } from "@/lib/auth";
import {
  TeamManager,
  type PartnerCardItem,
  type TeamAdminItem,
} from "@/components/settings/TeamManager";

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

  let teamAdmins: TeamAdminItem[] = (admins ?? []).map((a) => ({
    ...a,
    email: a.user_id === session.userId ? session.email : null,
    lastSignInAt: null,
  }));

  if (isServiceRoleConfigured() && (admins?.length ?? 0) > 0) {
    const service = createServiceClient();
    teamAdmins = await Promise.all(
      (admins ?? []).map(async (a) => {
        try {
          const { data } = await service.auth.admin.getUserById(a.user_id);
          return {
            ...a,
            email: data?.user?.email ?? (a.user_id === session.userId ? session.email : null),
            lastSignInAt: data?.user?.last_sign_in_at ?? null,
          };
        } catch {
          return {
            ...a,
            email: a.user_id === session.userId ? session.email : null,
            lastSignInAt: null,
          };
        }
      })
    );
  }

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
      initialAdmins={teamAdmins}
      initialPartners={partnerItems}
      currentUserId={session.userId}
      currentEmail={session.email}
      currentRole={session.role}
      initialTab={initialTab}
    />
  );
}
