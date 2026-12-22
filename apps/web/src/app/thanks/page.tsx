import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { ThanksTracker } from "@/components/ThanksTracker";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { isStoreEnabled } from "@/lib/store";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Pedido confirmado · Galene",
  description: "Confirmación de tu compra en Galene.",
  alternates: { canonical: "/thanks" },
  robots: { index: false, follow: false },
};

export default async function Thanks() {
  await connection();
  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);
  const isSignedIn = Boolean(member.userId);
  const isEn = locale === "en";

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
          locale={locale}
        />
      ) : (
        <PageHeaderV3 locale={locale} theme="night" />
      )}

      <main className="pg-thanks-main">
        <p className="pg-cap pg-thanks-cap">
          {isEn ? "Order confirmed" : "Pedido confirmado"}
        </p>
        <h1 className="pg-serif pg-thanks-h1">
          {isEn ? "Thank you for your order." : "Gracias por tu pedido."}
        </h1>

        <div aria-hidden="true" className="pg-ring-lockup">
          <Image
            src="/brand/galene-ring.webp"
            alt=""
            width={1670}
            height={975}
            priority
            unoptimized
            decoding="async"
            className="pg-ring-img"
          />
          <div className="pg-ring-ln-l" />
          <div className="pg-ring-ln-r" />
          <div className="pg-ring-joint pg-ring-joint-l" />
          <div className="pg-ring-joint pg-ring-joint-r" />
        </div>

        <p className="pg-thanks-lead" style={{ color: "#E9CD92" }}>
          {isEn
            ? "We sent your receipt to your email. As soon as your order ships, we will share your tracking number."
            : "Enviamos tu recibo a tu correo. En cuanto preparemos tu envío, te compartiremos el número de seguimiento."}
        </p>

        <div className="pg-thanks-grid">
          <div className="pg-thanks-step">
            <h2 className="pg-serif">
              {isEn ? "Check your email" : "Revisa tu correo"}
            </h2>
            <p>
              {isEn
                ? "Your Stripe receipt and full order summary are waiting there."
                : "Ahí encontrarás tu recibo de Stripe y el resumen completo de tu compra."}
            </p>
          </div>
          <div className="pg-thanks-step pg-thanks-step-gold">
            <h2 className="pg-serif">
              {isEn ? "Track in My account" : "Seguimiento en Mi cuenta"}
            </h2>
            <p>
              {isEn
                ? "Check fulfillment status, carrier, and tracking number anytime."
                : "Puedes ver el estado de preparación, transportadora y número de guía en cualquier momento."}
            </p>
          </div>
          <div className="pg-thanks-step">
            <h2 className="pg-serif">
              {isEn ? "In the meantime" : "Mientras tanto"}
            </h2>
            <p>
              {isEn
                ? "Explore new essays, episodes, and conversations in the Galene community."
                : "Explora los escritos, episodios y conversaciones de la comunidad en Galene."}
            </p>
          </div>
        </div>

        <div className="pg-thanks-actions">
          <Link
            className="btn-night"
            href={
              isSignedIn
                ? localizePath("/account/pedidos", locale)
                : localizePath("/join?next=/account/pedidos", locale)
            }
          >
            {isEn ? "View my orders" : "Ver mis pedidos"}
          </Link>
          <Link href={localizePath("/tienda", locale)} className="pg-thanks-back">
            {isEn ? "Back to store" : "Volver a la tienda"}
          </Link>
        </div>

        <p className="pg-fine-night pg-thanks-help">
          {isEn ? "Need help? Write to us at " : "¿Algo no está bien? Escríbenos a "}
          <a href="mailto:soporte@galenesleep.com">
            soporte@galenesleep.com
          </a>
        </p>
      </main>
      <FooterV3 locale={locale} />
    </div>
  );
}
