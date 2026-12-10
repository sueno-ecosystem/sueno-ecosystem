import Link from "next/link";

export function PageHeaderV3({ hideNav = false }: { hideNav?: boolean }) {
  return (
    <header className="pg-top">
      <Link className="pg-mark" href="/">
        GALENE
      </Link>
      {!hideNav && (
        <nav aria-label="Principal" className="pg-nav">
          <Link href="/tienda">Tienda</Link>
          <Link href="/join" className="pg-nav-cta">
            Entrar
          </Link>
        </nav>
      )}
    </header>
  );
}
