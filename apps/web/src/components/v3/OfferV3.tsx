import Link from "next/link";
import { localizePath, type Locale } from "@/lib/i18n";

export function OfferV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  return (
    <section
      id="v3offer"
      data-section="offer"
      className="v3-offer relative overflow-hidden"
    >
      {/* Bespoke Longevity Background: delicate concentric horizon ripples / growth rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 620"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="h-full w-full min-w-[960px]"
        >
          <defs>
            <radialGradient id="longevityGlow" cx="50%" cy="52%" r="48%">
              <stop offset="0%" stopColor="#B8893E" stopOpacity="0.14" />
              <stop offset="55%" stopColor="#D8C5A0" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#F6F1E9" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="longevityStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B8893E" stopOpacity="0" />
              <stop offset="22%" stopColor="#B8893E" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#8A6528" stopOpacity="0.42" />
              <stop offset="78%" stopColor="#B8893E" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#B8893E" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="1440" height="620" fill="url(#longevityGlow)" />

          {/* Calm concentric longevity waves (nights accumulating into decades) */}
          <path
            d="M-60 440 C 280 355, 520 330, 720 330 C 920 330, 1160 355, 1500 440"
            stroke="url(#longevityStroke)"
            strokeWidth="1.2"
            opacity="0.72"
          />
          <path
            d="M-60 475 C 290 385, 525 358, 720 358 C 915 358, 1150 385, 1500 475"
            stroke="url(#longevityStroke)"
            strokeWidth="1"
            opacity="0.58"
          />
          <path
            d="M-60 510 C 300 418, 530 390, 720 390 C 910 390, 1140 418, 1500 510"
            stroke="url(#longevityStroke)"
            strokeWidth="1"
            opacity="0.45"
          />
          <path
            d="M-60 548 C 310 452, 535 424, 720 424 C 905 424, 1130 452, 1500 548"
            stroke="url(#longevityStroke)"
            strokeWidth="0.9"
            opacity="0.34"
          />
          <path
            d="M-60 588 C 320 490, 540 462, 720 462 C 900 462, 1120 490, 1500 588"
            stroke="url(#longevityStroke)"
            strokeWidth="0.85"
            opacity="0.24"
          />
          <path
            d="M-60 404 C 270 324, 515 302, 720 302 C 925 302, 1170 324, 1500 404"
            stroke="url(#longevityStroke)"
            strokeWidth="0.9"
            opacity="0.38"
          />
          <path
            d="M-60 368 C 260 294, 510 274, 720 274 C 930 274, 1180 294, 1500 368"
            stroke="url(#longevityStroke)"
            strokeWidth="0.8"
            opacity="0.22"
          />

          {/* Subtle milestone dots along the center longevity meridian */}
          <circle cx="720" cy="330" r="2.5" fill="#B8893E" opacity="0.5" />
          <circle cx="720" cy="390" r="2" fill="#B8893E" opacity="0.32" />
          <circle cx="720" cy="462" r="1.8" fill="#B8893E" opacity="0.2" />
        </svg>
      </div>

      <div className="relative z-10">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-[#8A6528]">
          {isEn ? "Longevity · Night by night" : "Longevidad · Noche a noche"}
        </p>
        <h2 className="v3-h2 v3-offer-title">
          {isEn ? "Start today with Galene." : "Empieza hoy en Galene."}
        </h2>
        <p className="v3-offer-lead">
          {isEn
            ? "Two ways we walk with you: join the community for free or explore our pieces crafted for rest."
            : "Dos formas de acompañarte: entra gratis a la comunidad o explora nuestras piezas hechas para el descanso."}
        </p>

        <div id="founding" className="v3-offer-grid">
          <div className="v3-offer-card v3-offer-card-day">
            <span className="v3-pill v3-offer-pill-day">
              {isEn ? "Community · Free" : "Comunidad · Gratis"}
            </span>
            <span className="v3-offer-price">
              {isEn ? "Start today" : "Empieza hoy"}
            </span>
            <span className="v3-offer-desc-day">
              {isEn
                ? "Create your free account to enter The 4am Journal, read our guides, and listen to the podcast."
                : "Crea tu cuenta gratis para entrar al Diario de las 4am, leer las guías y escuchar el podcast."}
            </span>
            <div className="v3-offer-cta-wrap">
              <Link
                href={localizePath("/join", locale)}
                className="btn-day v3-offer-cta inline-flex w-full items-center justify-center no-underline"
              >
                {isEn ? "Create free account" : "Crear cuenta gratis"}
              </Link>
            </div>
          </div>

          <div className="v3-offer-card v3-offer-card-night">
            <span className="v3-pill v3-offer-pill-night">
              Galene Atelier · La Selección
            </span>
            <span className="v3-offer-price">
              {isEn ? "The store" : "La tienda"}
            </span>
            <span className="v3-offer-desc-night">
              {isEn
                ? "Objects crafted in Colombia for your rest — like our silk eye mask — alongside our curated selection."
                : "Objetos hechos en Colombia para tu descanso — como el antifaz de seda — y nuestra selección curada."}
            </span>
            <div className="v3-offer-cta-wrap">
              <Link
                href={localizePath("/tienda", locale)}
                className="btn-night v3-offer-cta v3-offer-cta-night inline-flex w-full items-center justify-center no-underline"
              >
                {isEn ? "Explore the store" : "Explorar la tienda"}
              </Link>
            </div>
          </div>
        </div>

        <p className="v3-offer-footnote">
          {isEn
            ? "A long life is built night by night. No noise, no miracle promises."
            : "Una vida larga se construye noche a noche. Sin ruido, sin promesas milagrosas."}
        </p>
      </div>
    </section>
  );
}
