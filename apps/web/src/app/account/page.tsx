import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AccountClient } from "@/components/v3/AccountClient";
import { MemberShell } from "@/components/member/MemberShell";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { isStoreEnabled } from "@/lib/store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Mi cuenta · Galene",
  description: "Gestiona tu perfil, preferencias y acceso en Galene.",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  await connection();
  if (!isSupabaseConfigured()) {
    redirect("/join?next=/account");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/join?next=/account");
  }

  const [{ data: profile }, { data: isActive }, { data: membershipEnabledRaw }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, locale, marketing_opt_in")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.rpc("is_active_member"),
      supabase.rpc("is_membership_enabled"),
    ]);

  const membershipEnabled = Boolean(membershipEnabledRaw);

  let hasClaimedPresale = false;
  try {
    const { data: presaleRows } = await supabase.rpc("get_my_claimable_presale");
    const row =
      Array.isArray(presaleRows) && presaleRows.length > 0
        ? presaleRows[0]
        : null;
    hasClaimedPresale = Boolean(row?.claimed_at);
  } catch {
    hasClaimedPresale = false;
  }

  const isFounder = Boolean(isActive) || hasClaimedPresale;

  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);

  return (
    <MemberShell
      active="account"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn
    >
      <AccountClient
        initialDisplayName={profile?.display_name ?? ""}
        initialLocale={profile?.locale === "en" ? "en" : "es"}
        initialMarketingOptIn={Boolean(profile?.marketing_opt_in)}
        email={user.email ?? "[correo]"}
        lastSignInAt={user.last_sign_in_at ?? null}
        isFounder={isFounder}
        membershipEnabled={membershipEnabled}
        locale={locale}
      />
    </MemberShell>
  );
}
