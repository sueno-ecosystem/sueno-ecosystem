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
  avatarUrl = null,
  storeEnabled = false,
  isSignedIn = true,
}: {
  active: MemberNavSection;
  firstName: string | null;
  avatarUrl?: string | null;
  storeEnabled?: boolean;
  isSignedIn?: boolean;
}) {
  // Public storefront header for unauthenticated visitors (e.g. /tienda):
  // Never expose member-area navigation (Inicio, Comunidad, Aprende, Avatar) before login.
  if (!isSignedIn) {
    return (
      <header className="ma-mh">
        <Link href="/" className="ma-mark">
          GALENE
        </Link>

        <nav aria-label="Tienda">
          <Link
            href="/tienda"
            className={active === "tienda" ? "on" : ""}
            aria-current={active === "tienda" ? "page" : undefined}
          >
            Tienda
          </Link>
        </nav>

        <Link
          href="/join?next=/inicio"
          className="inline-flex h-9 items-center rounded-full border border-[#B8893E] bg-[#161A31] px-4 text-xs font-medium text-[#F6F1E9] no-underline transition hover:bg-[#23284A]"
        >
          Entrar
        </Link>
      </header>
    );
  }

  const initial = (firstName?.trim()[0] || "G").toUpperCase();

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
          href="/account"
          className={`ma-avlink ${active === "account" ? "on" : ""}`}
          aria-label="Mi cuenta"
          title="Mi cuenta"
        >
          <span className="ma-av overflow-hidden" aria-hidden="true">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              initial
            )}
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
