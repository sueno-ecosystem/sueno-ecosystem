import Image from "next/image";
import Link from "next/link";
import { ThanksTracker } from "@/components/ThanksTracker";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import "../pages.css";

export const metadata = {
  title: "Ya eres fundadora · Galene",
  alternates: { canonical: "/thanks" },
  robots: { index: false, follow: false },
};

export default function Thanks() {
  return (
    <div className="pg pg-night">
      <ThanksTracker />
      <PageHeaderV3 />
      <main className="pg-thanks-main">
        <div aria-hidden="true" className="pg-ring-lockup">
          <Image
            src="/brand/galene-ring.webp"
            alt=""
            width={1670}
            height={975}
            priority
            unoptimized
            className="pg-ring-img"
          />
          <div className="pg-ring-ln-l" />
          <div className="pg-ring-ln-r" />
        </div>

        <p className="pg-cap pg-thanks-cap">Pago confirmado</p>
        <h1 className="pg-serif pg-thanks-h1">Ya eres fundadora.</h1>
        <p className="pg-thanks-lead">
          Gracias por confiar en Galene desde el principio. Te escribimos a{" "}
          <span className="pg-ph-night">[correo]</span> con tu recibo.
        </p>

        <div className="pg-thanks-grid">
          <div className="pg-thanks-step">
            <h2 className="pg-serif">Revisa tu correo</h2>
            <p>Ahí están tu recibo y lo que incluye tu lugar de fundadora.</p>
          </div>
          <div className="pg-thanks-step pg-thanks-step-gold">
            <h2 className="pg-serif">Cuando abramos la app</h2>
            <p>
              Te avisamos. Entras con este mismo correo y tu acceso de{" "}
              <span className="pg-ph-night">[N] meses</span> empieza ese día.
            </p>
          </div>
          <div className="pg-thanks-step">
            <h2 className="pg-serif">Mientras tanto</h2>
            <p>Escucha el podcast. Cada episodio es una noche menos sola.</p>
          </div>
        </div>

        <div className="pg-thanks-actions">
          <Link className="btn-night" href="/#v3channels">
            Escuchar el podcast
          </Link>
          <Link href="/" className="pg-thanks-back">
            Volver al inicio
          </Link>
        </div>

        <p className="pg-fine-night pg-thanks-help">
          ¿Algo no está bien? Escríbenos a{" "}
          <a href="mailto:support@galenerituals.com">
            support@galenerituals.com
          </a>
        </p>
      </main>
      <FooterV3 />
    </div>
  );
}
