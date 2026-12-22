import Image from "next/image";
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
      {/* Centered Profile Circle + Perfil Header + Side-to-Side Secondary Ring */}
      <div className="ma-wrap pt-8 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#1F2340] font-serif text-[22px] text-[#E9CD92] shadow-[0_8px_20px_rgba(31,35,64,0.16)]">
          {(member.firstName?.[0] ?? user.email?.[0] ?? "G").toUpperCase()}
        </div>
        <p className="ma-cap m-0 text-[#8A6528]">
          {locale === "en" ? "Settings" : "Ajustes"}
        </p>
        <h1 className="ma-serif m-0 mt-1 text-[clamp(36px,4.4vw,52px)] leading-[1.02] text-[#1F2340]">
          {locale === "en" ? "Profile" : "Perfil"}
        </h1>
      </div>

      <div className="relative my-5 w-full overflow-hidden" aria-hidden="true">
        <Image
          src="/brand/galene-ring-top.webp"
          alt=""
          width={3840}
          height={640}
          unoptimized
          decoding="async"
          className="mx-auto block h-[48px] w-[108%] max-w-none object-cover sm:h-[64px]"
          style={{
            filter:
              "drop-shadow(0 -6px 14px rgba(233,205,146,0.45)) drop-shadow(0 12px 22px rgba(31,35,64,0.22))",
          }}
        />
      </div>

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
