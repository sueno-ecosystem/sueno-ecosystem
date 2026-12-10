import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ThanksTracker } from "@/components/ThanksTracker";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getMemberContext } from "@/lib/member-server";
import { isStoreEnabled } from "@/lib/store";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Pedido confirmado · Galene",
  alternates: { canonical: "/thanks" },
  robots: { index: false, follow: false },
};

export default async function Thanks() {
  await connection();
  const member = await getMemberContext();
  const isSignedIn = Boolean(member.userId);

  return (
    <div className="pg pg-night">
      <ThanksTracker />
      {isSignedIn ? (
        <MemberHeader
          active="tienda"
          firstName={member.firstName}
          avatarUrl={member.avatarUrl}
          storeEnabled={isStoreEnabled()}
          isSignedIn
        />
      ) : (
        <PageHeaderV3 />
      )}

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

        <p className="pg-cap pg-thanks-cap">Pedido confirmado</p>
        <h1 className="pg-serif pg-thanks-h1">Gracias por tu pedido.</h1>
        <p className="pg-thanks-lead">
          Enviamos tu recibo a tu correo. En cuanto preparemos tu envío, te
          compartiremos el número de seguimiento.
        </p>

        <div className="pg-thanks-grid">
          <div className="pg-thanks-step">
            <h2 className="pg-serif">Revisa tu correo</h2>
            <p>
              Ahí encontrarás tu recibo de Stripe y el resumen completo de tu
              compra.
            </p>
          </div>
          <div className="pg-thanks-step pg-thanks-step-gold">
            <h2 className="pg-serif">Seguimiento en Mi cuenta</h2>
            <p>
              Puedes ver el estado de preparación, transportadora y número de
              guía en cualquier momento.
            </p>
          </div>
          <div className="pg-thanks-step">
            <h2 className="pg-serif">Mientras tanto</h2>
            <p>
              Explora los escritos, episodios y conversaciones de la comunidad
              en Galene.
            </p>
          </div>
        </div>

        <div className="pg-thanks-actions">
          <Link
            className="btn-night"
            href={isSignedIn ? "/account/pedidos" : "/join?next=/account/pedidos"}
          >
            Ver mis pedidos
          </Link>
          <Link href="/tienda" className="pg-thanks-back">
            Volver a la tienda
          </Link>
        </div>

        <p className="pg-fine-night pg-thanks-help">
          ¿Algo no está bien? Escríbenos a{" "}
          <a href="mailto:soporte@galenerituals.com">
            soporte@galenerituals.com
          </a>
        </p>
      </main>
      <FooterV3 />
    </div>
  );
}
