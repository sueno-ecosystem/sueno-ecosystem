import Link from "next/link";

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
  storeEnabled = false,
  isSignedIn = true,
}: {
  active: MemberNavSection;
  firstName: string | null;
  storeEnabled?: boolean;
  isSignedIn?: boolean;
}) {
  const initial = (firstName?.trim()[0] || "G").toUpperCase();
  const accountHref = isSignedIn ? "/account" : "/join";
  const accountLabel = isSignedIn ? "Mi cuenta" : "Entrar";

  const navItems: Array<{ key: MemberNavSection; href: string; label: string }> = [
    { key: "inicio", href: "/inicio", label: "Inicio" },
    { key: "comunidad", href: "/comunidad", label: "Comunidad" },
    { key: "aprende", href: "/aprende", label: "Aprende" },
    ...(storeEnabled ? [{ key: "tienda" as const, href: "/tienda", label: "Tienda" }] : []),
  ];

  return (
    <>
      <header className="ma-mh">
        <Link href="/inicio" className="ma-mark">
          GALENE
        </Link>

        <nav aria-label="Principal">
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

        <Link
          href={accountHref}
          className={`ma-avlink ${active === "account" ? "on" : ""}`}
          aria-label={accountLabel}
          title={accountLabel}
        >
          <span className="ma-av" aria-hidden="true">
            {initial}
          </span>
        </Link>
      </header>

      <nav className="ma-mh-mobile-nav" aria-label="Principal móvil">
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
