import { redirect } from "next/navigation";
import Image from "next/image";
import { connection } from "next/server";
import type { Metadata } from "next";
import { JoinClient } from "@/components/v3/JoinClient";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { safeRedirectPath } from "@/lib/redirects";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const seo = await getSiteSeo(locale);
  const isEn = locale === "en";
  return buildPageMetadata({
    seo,
    locale,
    path: "/join",
    pageTitle: isEn ? "Sign in" : "Entrar",
    description: isEn
      ? "Sign in or create your free Galene account to read the journal, listen to the podcast, and access your orders."
      : "Entra o crea tu cuenta gratis en Galene para acceder a la comunidad, las guías y tus pedidos.",
  });
}

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  await connection();
  const [params, locale] = await Promise.all([
    searchParams,
    getRequestLocale(),
  ]);
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error;

  const nextPath = rawNext ? safeRedirectPath(rawNext, "") || null : null;
  const initialError = rawError === "auth";

  // Already signed in: skip login and OAuth consent altogether.
  if (isSupabaseConfigured() && !initialError) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect(nextPath || localizePath("/inicio", locale));
    }
  }

  const isTrue = (v: string | undefined) => {
    const clean = v?.trim().toLowerCase();
    return clean === "true" || clean === "1";
  };
  const appleEnabled = isTrue(process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED);
  const googleEnabled = isTrue(process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
  const isProduction =
    process.env.VERCEL_ENV === "production" ||
    (process.env.NODE_ENV === "production" && !process.env.VERCEL_ENV);

  return (
    <>
      <JoinClient
        nextPath={nextPath}
        initialError={initialError}
        appleEnabled={appleEnabled}
        googleEnabled={googleEnabled}
        turnstileSiteKey={turnstileSiteKey}
        isProduction={isProduction}
        locale={locale}
      />
      {/* Side-to-Side Secondary Ring Below Sign In */}
      <div className="relative my-4 w-full overflow-hidden" aria-hidden="true">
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
      <FooterV3 withDusk locale={locale} />
    </>
  );
}
