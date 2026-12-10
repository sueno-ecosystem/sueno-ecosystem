import Link from "next/link";
import { AvatarMenu } from "@/components/shared/AvatarMenu";
import { LocaleToggle } from "@/components/shared/LocaleToggle";
import { localizePath, type Locale } from "@/lib/i18n";

export type MemberNavSection =
  | "inicio"
  | "comunidad"
  | "aprende"
  | "tienda"
  | "account"
  | "none";

export function MemberHeader({
  active,
  firstName,
  avatarUrl = null,
  storeEnabled = false,
  isSignedIn = true,
  locale = "es",
}: {
  active: MemberNavSection;
  firstName: string | null;
  avatarUrl?: string | null;
  storeEnabled?: boolean;
  isSignedIn?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === "en";

  // Public storefront header for unauthenticated visitors (e.g. /tienda):
  // Never expose member-area navigation (Inicio, Comunidad, Aprende, Avatar) before login.
  if (!isSignedIn) {
    return (
      <header className="ma-mh">
        <Link href={localizePath("/", locale)} className="ma-mark">
          GALENE
        </Link>

        <nav aria-label={isEn ? "Store" : "Tienda"}>
          <Link
            href={localizePath("/tienda", locale)}
            className={active === "tienda" ? "on" : ""}
            aria-current={active === "tienda" ? "page" : undefined}
          >
            {isEn ? "Store" : "Tienda"}
          </Link>
        </nav>

        <div className="flex items-center justify-end gap-3">
          <LocaleToggle locale={locale} variant="day" />
          <Link
            href={localizePath("/join?next=/inicio", locale)}
            className="inline-flex h-9 items-center rounded-full border border-[#B8893E] bg-[#161A31] px-4 text-xs font-medium text-[#F6F1E9] no-underline transition hover:bg-[#23284A]"
          >
            {isEn ? "Sign in" : "Entrar"}
          </Link>
        </div>
      </header>
    );
  }

  const navItems: Array<{ key: MemberNavSection; href: string; label: string }> = [
    { key: "inicio", href: localizePath("/inicio", locale), label: isEn ? "Home" : "Inicio" },
    {
      key: "comunidad",
      href: localizePath("/comunidad", locale),
      label: isEn ? "Community" : "Comunidad",
    },
    { key: "aprende", href: localizePath("/aprende", locale), label: isEn ? "Learn" : "Aprende" },
    ...(storeEnabled
      ? [{ key: "tienda" as const, href: localizePath("/tienda", locale), label: isEn ? "Store" : "Tienda" }]
      : []),
  ];

  return (
    <>
      <header className="ma-mh">
        <Link href={localizePath("/inicio", locale)} className="ma-mark">
          GALENE
        </Link>

        <nav aria-label={isEn ? "Primary" : "Principal"}>
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={active === item.key ? "on" : ""}
              aria-current={active === item.key ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-3">
          <LocaleToggle locale={locale} variant="day" />
          <AvatarMenu
            firstName={firstName}
            avatarUrl={avatarUrl}
            isAccountActive={active === "account"}
            locale={locale}
          />
        </div>
      </header>

      <nav
        className="ma-mh-mobile-nav"
        aria-label={isEn ? "Primary mobile" : "Principal móvil"}
      >
        {navItems.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={active === item.key ? "on" : ""}
            aria-current={active === item.key ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
