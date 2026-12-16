import { redirect } from "next/navigation";
import { connection } from "next/server";
import { JoinClient } from "@/components/v3/JoinClient";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Entrar · Galene",
  alternates: { canonical: "/join" },
};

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
      <FooterV3 withDusk locale={locale} />
    </>
  );
}
