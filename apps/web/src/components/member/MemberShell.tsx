import Link from "next/link";
import "@/app/member-area.css";

export function MemberShell({
  active,
  firstName,
  storeEnabled,
  children,
}: {
  active: "inicio" | "comunidad" | "aprende" | "tienda" | "none";
  firstName: string | null;
  storeEnabled: boolean;
  children: React.ReactNode;
}) {
  const initial = (firstName?.trim()[0] || "G").toUpperCase();

  return (
    <div className="ma-pg">
      <header className="ma-mh">
        <Link href="/inicio" className="ma-mark">
          GALENE
        </Link>
        <nav aria-label="Principal">
          <Link href="/inicio" className={active === "inicio" ? "on" : ""}>
            Inicio
          </Link>
          <Link href="/comunidad" className={active === "comunidad" ? "on" : ""}>
            Comunidad
          </Link>
          <Link href="/aprende" className={active === "aprende" ? "on" : ""}>
            Aprende
          </Link>
          {storeEnabled && (
            <Link href="/tienda" className={active === "tienda" ? "on" : ""}>
              Tienda
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/account" className="text-sm text-[#5A6B7E] no-underline hover:text-[#1F2340]">
            Mi cuenta
          </Link>
          <span className="ma-av" aria-hidden="true">
            {initial}
          </span>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer
        className="ma-meta mt-24 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E0D6] px-[max(24px,4vw)] py-7"
      >
        <span>
          © [LLC] · Galene acompaña, no diagnostica. Si algo te preocupa, habla con tu médica.
        </span>
        <span className="flex items-center gap-3">
          <Link href="/privacy" className="no-underline hover:underline">
            Privacidad
          </Link>
          <span>·</span>
          <span>soporte@galenesleep.com</span>
        </span>
      </footer>
    </div>
  );
}
