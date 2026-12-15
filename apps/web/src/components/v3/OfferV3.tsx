import Link from "next/link";
import { localizePath, type Locale } from "@/lib/i18n";

// 22 closely spaced concentric longevity waves spanning the full frame edge-to-edge
const LONGEVITY_WAVES = Array.from({ length: 22 }, (_, i) => {
  const apexY = 58 + i * 28;
  const edgeDrop = 76 + Math.round(i * 1.4);
  const edgeY = apexY + edgeDrop;
  const ctrlY = apexY + 14;
  // Softly fade toward top and bottom edges so waves melt into Marfil
  const distFromMid = Math.abs(i - 10.5) / 10.5;
  const opacity = Number((0.46 - distFromMid * 0.28).toFixed(2));
  const strokeWidth = i % 4 === 0 ? 1.15 : 0.85;
  const delay = `${(-i * 0.48).toFixed(2)}s`;
  const duration = `${(8.6 + (i % 4) * 0.9).toFixed(1)}s`;
  return {
    id: i,
    d: `M-120 ${edgeY} C 280 ${ctrlY + 20}, 520 ${apexY}, 720 ${apexY} C 920 ${apexY}, 1160 ${ctrlY + 20}, 1560 ${edgeY}`,
    opacity,
    strokeWidth,
    delay,
    duration,
  };
});

export function OfferV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  return (
    <section
      id="v3offer"
      data-section="offer"
      className="v3-offer relative overflow-hidden"
    >
      {/* Full-width longevity waves across the entire frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 720"
          fill="none"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <defs>
            <radialGradient id="longevityGlow" cx="50%" cy="54%" r="54%">
              <stop offset="0%" stopColor="#B8893E" stopOpacity="0.13" />
              <stop offset="55%" stopColor="#D8C5A0" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#F6F1E9" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="longevityStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B8893E" stopOpacity="0.22" />
              <stop offset="25%" stopColor="#B8893E" stopOpacity="0.48" />
              <stop offset="50%" stopColor="#8A6528" stopOpacity="0.62" />
              <stop offset="75%" stopColor="#B8893E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#B8893E" stopOpacity="0.22" />
            </linearGradient>
          </defs>

          <rect width="1440" height="720" fill="url(#longevityGlow)" />

          {LONGEVITY_WAVES.map((wave) => (
            <path
              key={wave.id}
              d={wave.d}
              stroke="url(#longevityStroke)"
              strokeWidth={wave.strokeWidth}
              opacity={wave.opacity}
              vectorEffect="non-scaling-stroke"
              className="v3-longevity-wave"
              style={{
                animationDelay: wave.delay,
                animationDuration: wave.duration,
              }}
            />
          ))}
        </svg>
      </div>

      <div className="v3-offer-inner relative z-10">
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
