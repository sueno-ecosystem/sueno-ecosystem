import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { BienvenidaClient } from "@/components/member/BienvenidaClient";
import { RingIntro } from "@/components/shared/RingIntro";

export const instant = false;

export const metadata: Metadata = {
  title: "Bienvenida — Galene",
  description: "Tu lugar en Galene está listo.",
  robots: { index: false, follow: false },
};

export default async function BienvenidaPage() {
  await connection();
  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);
  const isEn = locale === "en";

  if (!member.userId) {
    redirect(localizePath("/join?next=/bienvenida", locale));
  }

  let initialDisplayName = "";
  let initialLocale: "es" | "en" = "es";
  let initialMarketingOptIn = false;

  const supabase = await createWebServerSupabase();
  if (supabase) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, locale, marketing_opt_in, onboarding_completed_at")
      .eq("id", member.userId)
      .maybeSingle();
    if (profile?.onboarding_completed_at) {
      redirect(localizePath("/inicio", locale));
    }
    if (profile) {
      initialDisplayName = profile.display_name ?? "";
      initialLocale = profile.locale === "en" ? "en" : "es";
      initialMarketingOptIn = Boolean(profile.marketing_opt_in);
    }
  }

  return (
    <MemberShell
      active="none"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn
    >
      <div
        className="relative overflow-hidden pb-8 pt-12 text-[#F6F1E9]"
        style={{ background: "linear-gradient(180deg, #181B33 0%, #1F2340 100%)" }}
      >
        <div className="ma-wrap text-center">
          <p className="ma-cap m-0 text-[#E9CD92]">
            {isEn ? "Your account is ready" : "Tu cuenta está lista"}
          </p>
          <h1 className="ma-serif mt-2 text-[clamp(44px,5.4vw,72px)] leading-[1.02] text-[#F6F1E9]">
            {member.firstName
              ? isEn
                ? `Welcome to Galene, ${member.firstName}.`
                : `Bienvenida a Galene, ${member.firstName}.`
              : isEn
                ? "Welcome to Galene."
                : "Bienvenida a Galene."}
          </h1>
          <div className="mx-auto mt-6 max-w-[320px]">
            <RingIntro maxWidth={320} priority />
          </div>
          <p className="mx-auto mt-5 max-w-[540px] text-[#E9CD92]">
            {isEn
              ? "Three short steps and you are in. You can change everything later in My account."
              : "Tres pasos cortos y entras. Puedes cambiar todo después en Mi cuenta."}
          </p>
        </div>
      </div>
      {/* Dedicated Text-Free Shadow Transition from Midnight Blue to Marfil */}
      <div
        className="h-10 w-full"
        aria-hidden="true"
        style={{
          background:
            "linear-gradient(180deg, #1F2340 0%, #464E6D 36%, #A8AAB8 72%, #E6E0D6 90%, #F6F1E9 100%)",
        }}
      />

      <BienvenidaClient
        initialDisplayName={initialDisplayName}
        initialLocale={initialLocale}
        initialMarketingOptIn={initialMarketingOptIn}
        locale={locale}
      />
    </MemberShell>
  );
}
