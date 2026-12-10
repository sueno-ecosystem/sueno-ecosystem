import Link from "next/link";

export function PageHeaderV3({ hideNav = false }: { hideNav?: boolean }) {
  return (
    <header className="pg-top">
      <Link className="pg-mark" href="/">
        GALENE
      </Link>
      {!hideNav && (
        <nav aria-label="Principal" className="pg-nav flex items-center gap-5">
          <Link href="/tienda">Tienda</Link>
          <Link
            href="/join"
            className="inline-flex h-9 items-center rounded-full border border-[#B8893E] bg-[#161A31] px-4 text-xs font-medium text-[#F6F1E9] no-underline transition hover:bg-[#23284A]"
          >
            Entrar
          </Link>
        </nav>
      )}
    </header>
  );
}
