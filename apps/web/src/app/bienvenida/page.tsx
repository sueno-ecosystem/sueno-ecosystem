import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { BienvenidaClient } from "@/components/member/BienvenidaClient";
import "@/app/member-area.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Bienvenida — Galene",
  robots: { index: false, follow: false },
};

export default async function BienvenidaPage() {
  await connection();
  const member = await getMemberContext();

  let initialDisplayName = "";
  let initialLocale: "es" | "en" = "es";
  let initialMarketingOptIn = false;

  if (member.userId) {
    const supabase = await createWebServerSupabase();
    if (supabase) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, locale, marketing_opt_in")
        .eq("id", member.userId)
        .maybeSingle();
      if (profile) {
        initialDisplayName = profile.display_name ?? "";
        initialLocale = profile.locale === "en" ? "en" : "es";
        initialMarketingOptIn = Boolean(profile.marketing_opt_in);
      }
    }
  }

  return (
    <div className="ma-pg">
      <div className="ma-night relative overflow-hidden pb-16">
        <header className="flex items-center justify-between px-[max(24px,4vw)] py-6">
          <Link href="/inicio" className="ma-mark text-[#F6F1E9]">
            GALENE
          </Link>
        </header>

        <div className="ma-wrap text-center">
          <div className="mx-auto mt-2 max-w-[280px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/galene-ring.webp"
              alt=""
              aria-hidden="true"
              className="block w-full"
            />
          </div>
          <p className="ma-cap mt-8 text-[#C9CFD6]">Tu cuenta está lista</p>
          <h1 className="ma-serif mt-3 text-[clamp(44px,5.4vw,72px)] leading-[1.02] text-[#F6F1E9]">
            {member.firstName
              ? `Bienvenida a Galene, ${member.firstName}.`
              : "Bienvenida a Galene."}
          </h1>
          <p className="mx-auto mt-4 max-w-[540px] text-[#C9CFD6]">
            Tres pasos cortos y entras. Puedes cambiar todo después en Mi cuenta.
          </p>
        </div>
      </div>

      <BienvenidaClient
        initialDisplayName={initialDisplayName}
        initialLocale={initialLocale}
        initialMarketingOptIn={initialMarketingOptIn}
      />
    </div>
  );
}
