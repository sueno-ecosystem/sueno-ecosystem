"use client";

import { usePathname, useRouter } from "next/navigation";
import { LOCALE_COOKIE, switchLocalePath, type Locale } from "@/lib/i18n";

export function LocaleToggle({
  locale,
  variant = "night",
}: {
  locale: Locale;
  variant?: "night" | "day";
}) {
  const router = useRouter();
  const pathname = usePathname() || "/";

  function handleSwitch(next: Locale) {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    const search = typeof window !== "undefined" ? window.location.search : "";
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const target = switchLocalePath(`${pathname}${search}${hash}`, next);
    router.push(target);
    router.refresh();
  }

  const isNight = variant === "night";

  return (
    <div
      role="group"
      aria-label={locale === "en" ? "Language" : "Idioma"}
      className={`inline-flex items-center rounded-full p-0.5 text-[11px] font-medium tracking-[0.1em] ${
        isNight
          ? "border border-[rgba(246,241,233,0.22)] bg-[rgba(246,241,233,0.06)]"
          : "border border-[#D9D2C5] bg-white/80"
      }`}
    >
      <button
        type="button"
        onClick={() => handleSwitch("es")}
        aria-pressed={locale === "es"}
        className={`cursor-pointer rounded-full border-0 px-2.5 py-1 transition ${
          locale === "es"
            ? isNight
              ? "bg-[#B8893E] text-[#F6F1E9]"
              : "bg-[#1F2340] text-[#F6F1E9]"
            : isNight
              ? "bg-transparent text-[#C9CFD6] hover:text-[#F6F1E9]"
              : "bg-transparent text-[#5A6B7E] hover:text-[#1F2340]"
        }`}
      >
        ES
      </button>
      <button
        type="button"
        onClick={() => handleSwitch("en")}
        aria-pressed={locale === "en"}
        className={`cursor-pointer rounded-full border-0 px-2.5 py-1 transition ${
          locale === "en"
            ? isNight
              ? "bg-[#B8893E] text-[#F6F1E9]"
              : "bg-[#1F2340] text-[#F6F1E9]"
            : isNight
              ? "bg-transparent text-[#C9CFD6] hover:text-[#F6F1E9]"
              : "bg-transparent text-[#5A6B7E] hover:text-[#1F2340]"
        }`}
      >
        EN
      </button>
    </div>
  );
}
