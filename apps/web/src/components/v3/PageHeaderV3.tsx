import Link from "next/link";
import { localizePath, type Locale } from "@/lib/i18n";

export function PageHeaderV3({
  hideNav = false,
  locale = "es",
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
      {!hideNav && (
        <nav
          aria-label={isEn ? "Primary" : "Principal"}
          className="pg-nav"
        >
          <Link href={localizePath("/tienda", locale)}>
            {isEn ? "Store" : "Tienda"}
          </Link>
          <Link href={localizePath("/join", locale)} className="pg-nav-cta">
            {isEn ? "Sign in" : "Entrar"}
          </Link>
        </nav>
      )}
    </header>
  );
}
