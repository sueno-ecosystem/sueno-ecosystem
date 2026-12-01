"use client";

import { useState } from "react";
import { CheckoutButton } from "@/components/CheckoutButton";

export function OfferV3() {
  const [country, setCountry] = useState<"US" | "CO">("US");
  const isUS = country === "US";

  return (
    <section data-ribbon="1" id="v3offer" data-section="offer" className="v3-offer">
      <h2 className="v3-h2 v3-offer-title">Sé de las primeras.</h2>
      <p className="v3-offer-lead">
        Las fundadoras entran antes que nadie y nos ayudan a darle forma a Galene.
      </p>

      <div role="group" aria-label="País" className="v3-country-toggle">
        <button
          type="button"
          onClick={() => setCountry("US")}
          aria-pressed={isUS}
          className={`v3-country-btn ${isUS ? "is-active" : ""}`}
        >
          EE. UU. · USD
        </button>
        <button
          type="button"
          onClick={() => setCountry("CO")}
          aria-pressed={!isUS}
          className={`v3-country-btn ${!isUS ? "is-active" : ""}`}
        >
          Colombia · COP
        </button>
      </div>

      <div id="founding" className="v3-offer-grid">
        <div className="v3-offer-card v3-offer-card-day">
          <span className="v3-pill v3-offer-pill-day">Membresía fundadora</span>
          <span className="v3-offer-price">{isUS ? "[$__]" : "[$__ COP]"}</span>
          <span className="v3-offer-desc-day">[N] meses de Galene desde el lanzamiento.</span>
          <CheckoutButton
            variant="day"
            location="founding"
            trackingProps={{ offer: "member", country }}
            loadingText="Abriendo pago…"
            errorFallback="No pudimos iniciar el pago. Intenta de nuevo."
            className="v3-offer-cta"
            wrapperClassName="v3-offer-cta-wrap"
          >
            Ser fundadora
          </CheckoutButton>
        </div>

        <div className="v3-offer-card v3-offer-card-night">
          <span className="v3-pill v3-offer-pill-night">Fundadora + antifaz</span>
          <span className="v3-offer-price">{isUS ? "[$__]" : "[$__ COP]"}</span>
          <span className="v3-offer-desc-night">
            La membresía y el antifaz de seda. Envío desde [mes].
          </span>
          <CheckoutButton
            variant="night"
            location="founding"
            trackingProps={{ offer: "bundle", country }}
            loadingText="Abriendo pago…"
            errorFallback="No pudimos iniciar el pago. Intenta de nuevo."
            className="v3-offer-cta v3-offer-cta-night"
            wrapperClassName="v3-offer-cta-wrap"
          >
            Quiero las dos
          </CheckoutButton>
        </div>
      </div>

      <p className="v3-offer-footnote">
        Reembolso completo antes del lanzamiento. [Confirmar política]
      </p>
    </section>
  );
}
