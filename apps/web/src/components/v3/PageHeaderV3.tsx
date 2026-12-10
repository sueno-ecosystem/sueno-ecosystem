import Link from "next/link";
import { LocaleToggle } from "@/components/shared/LocaleToggle";
import { localizePath, type Locale } from "@/lib/i18n";

export function PageHeaderV3({
  hideNav = false,
  locale = "es",
  theme = "day",
}: {
  hideNav?: boolean;
  locale?: Locale;
  theme?: "day" | "night";
}) {
  const isEn = locale === "en";

  return (
    <header className="pg-top">
      <Link className="pg-mark" href={localizePath("/", locale)}>
        GALENE
      </Link>
      {!hideNav ? (
        <nav
          aria-label={isEn ? "Primary" : "Principal"}
          className="pg-nav"
        >
          <Link href={localizePath("/tienda", locale)}>
            {isEn ? "Store" : "Tienda"}
          </Link>
          <LocaleToggle locale={locale} variant={theme} />
          <Link href={localizePath("/join", locale)} className="pg-nav-cta">
            {isEn ? "Sign in" : "Entrar"}
          </Link>
        </nav>
      ) : (
        <LocaleToggle locale={locale} variant={theme} />
      )}
    </header>
  );
}
