import Link from "next/link";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import "./pages.css";

export default function NotFound() {
  return (
    <div className="pg pg-night pg-404">
      <PageHeaderV3 theme="night" />
      <main className="pg-404-main">
        <p className="pg-cap pg-cap-muted-night">Error 404</p>
        <h1 className="pg-serif pg-404-h1">
          Esta página se perdió en la noche.
        </h1>
        <p className="pg-404-sub">
          Pasa. No todas las noches se completan. Volvamos a donde sí hay calma.
        </p>
        <div className="pg-404-cta">
          <Link className="btn-night" href="/">
            Volver al inicio
          </Link>
        </div>
      </main>
      <div aria-hidden="true" className="pg-404-horizon">
        <div className="pg-404-ln-l" />
        <div className="pg-404-ln-r" />
        <div className="pg-404-sea" />
      </div>
      <FooterV3 />
    </div>
  );
}
