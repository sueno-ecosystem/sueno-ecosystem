import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { FaqList } from "@/components/FaqList";
import { LandingTracker } from "@/components/LandingTracker";
import { WaitlistForm } from "@/components/WaitlistForm";
import { GenerationsV3 } from "@/components/v3/GenerationsV3";
import { HeroV3 } from "@/components/v3/HeroV3";
import { NightsTimelineV3 } from "@/components/v3/NightsTimelineV3";
import { OfferV3 } from "@/components/v3/OfferV3";
import {
  ApplePodcastsIcon,
  InstagramIcon,
  YouTubeIcon,
} from "@/components/v3/PlatformIcons";
import { RibbonLayer } from "@/components/v3/RibbonLayer";
import { resolveHeroHook } from "@/lib/hooks-v3";
import "./v3.css";

const V3_FAQS = [
  {
    q: "¿Cuándo abre Galene?",
    a: "Estamos construyéndola ahora. Las fundadoras entran primero.",
  },
  {
    q: "¿Mi diario es privado?",
    a: "Sí. Lo que escribes se queda en tu teléfono.",
  },
  {
    q: "¿Es un tratamiento médico?",
    a: "No. Galene acompaña, no diagnostica. Habla con tu médica antes de cambiar un medicamento.",
  },
  {
    q: "¿Envían a Colombia?",
    a: "[Confirmar países y tiempos de envío.]",
  },
  {
    q: "¿Y si cambio de opinión?",
    a: "Te devolvemos todo antes del lanzamiento. [Confirmar política.]",
  },
];

export const instant = false;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ hook?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const { hookId, hookText } = resolveHeroHook(params.hook);

  return (
    <main className="flex-1 min-w-0 v3-page">
      <LandingTracker />

      <RibbonLayer>
        {/* 1 · HERO + 280px DAWN */}
        <HeroV3 hookId={hookId} hookText={hookText} />
        <div aria-hidden="true" className="v3-dawn" />

        {/* 2 · ONE SENTENCE ON THE GOLD ARCH */}
        <section
          data-ribbon="1"
          data-arc-text="1"
          data-section="sentence"
          className="v3-sentence"
        >
          <h2 className="sr-only">El miedo no te deja dormir. La calma, sí.</h2>
          <p className="v3-sentence-sub">
            A las 4am te dijeron que dormir poco te quita años.
          </p>
        </section>

        {/* 3 · FOUNDER CARD */}
        <section data-section="founder" className="v3-founder-sec">
          <div
            role="img"
            aria-label="Foto de la fundadora junto a la ventana al amanecer, placeholder"
            className="v3-founder-card"
          >
            <div className="v3-card-top">
              <span className="v3-pill v3-card-pill">Quién te acompaña</span>
              <span className="v3-card-note">
                [Foto: ella junto a la ventana, 4am, luz baja]
              </span>
            </div>
            <div className="v3-founder-copy">
              <p className="v3-founder-quote">
                “Lo probé durante 21 noches. Te cuento qué cambió y qué no.”
              </p>
              <p className="v3-founder-attr">
                [Nombre], fundadora · Escúchala en el podcast →
              </p>
            </div>
          </div>
        </section>

        {/* 4 · GENERATIONS */}
        <GenerationsV3 />

        {/* 5 · 30,000 NIGHTS TIMELINE */}
        <NightsTimelineV3 />

        {/* 6 · THE APP */}
        <section id="v3app" data-ribbon="1" data-section="app" className="v3-app">
          <p className="v3-pill v3-app-kicker">
            Diario de las 4am · un diario de Galene
          </p>
          <h2 className="v3-h2 v3-app-title">Para cuando te despiertas.</h2>

          <div className="v3-phone-shell">
            <div className="v3-phone-screen">
              <svg
                width="56"
                height="32"
                viewBox="0 0 34 20"
                aria-hidden="true"
                className="v3-phone-logo"
              >
                <path
                  d="M1 12h8M25 12h8"
                  stroke="#C9CFD6"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M9 12a8 8 0 0 1 16 0"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.4"
                />
                <path
                  d="M1 17h32"
                  stroke="#C9CFD6"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <p className="v3-phone-headline">Estás despierta. Está bien.</p>
              <p className="v3-phone-sub">Despertarte no te está quitando años.</p>
              <div className="v3-phone-prompts">
                <span className="v3-phone-prompt">Escribir lo que cargo</span>
                <span className="v3-phone-prompt">Respirar un minuto</span>
                <span className="v3-phone-prompt">Escuchar algo en calma</span>
              </div>
            </div>
          </div>

          <div className="v3-app-pills">
            <span className="v3-pill v3-app-pill">Diario</span>
            <span className="v3-pill v3-app-pill">Aprender</span>
            <span className="v3-pill v3-app-pill">La Selección</span>
          </div>
        </section>

        {/* 7 · THE MASK */}
        <section data-section="mask" className="v3-mask-sec">
          <div
            role="img"
            aria-label="Macro del antifaz de seda, placeholder"
            className="v3-mask-card"
          >
            <div className="v3-silk" aria-hidden="true" />
            <div className="v3-card-top">
              <span className="v3-pill v3-card-pill">Galene Atelier</span>
              <span className="v3-card-note">
                [Video macro: seda en movimiento, luz de amanecer]
              </span>
            </div>
            <div className="v3-mask-bottom">
              <div className="v3-mask-copy">
                <p className="v3-mask-title">Antifaz de seda</p>
                <p className="v3-pill v3-mask-sub">Hecho a mano en Colombia</p>
              </div>
              <a className="btn-night v3-mask-cta" href="#v3offer">
                Reservar el mío
              </a>
            </div>
          </div>
        </section>

        {/* 8 · OFFER WITH US / CO TOGGLE */}
        <OfferV3 />

        {/* 9 · FAQ */}
        <section id="v3faq" data-ribbon="1" data-section="faq" className="v3-faq-sec">
          <FaqList variant="v3" items={V3_FAQS} />
        </section>

        {/* 10 · 300px DUSK + FOOTER */}
        <div aria-hidden="true" className="v3-dusk" />
        <footer data-section="footer" className="v3-footer">
          <div className="ft-inner">
            <div className="ft-split">
              <div className="ft-ring-col" aria-hidden="true">
                <div className="ft-ring-glow" />
                <div className="ft-ring-wrap">
                  <Image
                    src="/brand/galene-ring.webp"
                    alt=""
                    width={1670}
                    height={975}
                    unoptimized
                    className="ft-ring-img"
                  />
                  <div className="ft-ring-ln ft-ring-ln-l" />
                  <div className="ft-ring-ln ft-ring-ln-r" />
                </div>
              </div>

              <div className="ft-form-col">
                <p className="v3-footer-claim">Noches en calma. Días enteros.</p>
                <p className="v3-footer-sub">
                  Te avisamos cuando abra la app. Un correo, sin ruido.
                </p>
                <div className="v3-footer-wl">
                  <WaitlistForm variant="v3" />
                </div>
              </div>
            </div>

            <div aria-hidden="true" className="ft-divider" />

            <div className="ft-grid">
              <div>
                <p className="ft-brand">GALENE</p>
                <p className="ft-brand-note">
                  Una vida larga se construye noche a noche, en calma.
                </p>
              </div>

              <nav aria-label="Explora" className="ft-nav">
                <p className="ft-h">Explora</p>
                <Link href="/comunidad">Comunidad</Link>
                <Link href="/tienda">Tienda</Link>
                <Link href="/join">Entrar / Registrarse</Link>
                <Link href="/account">Mi cuenta</Link>
                <a href="#v3faq">Preguntas</a>
              </nav>

              <div id="v3channels">
                <p className="ft-h">Escúchala</p>
                <a className="ft-chan" href="#v3channels" aria-label="YouTube">
                  <YouTubeIcon size={36} />
                  <span>
                    <span className="ft-chan-name">YouTube</span>
                    <span className="ft-chan-handle">[@galene]</span>
                  </span>
                </a>
                <a
                  className="ft-chan"
                  href="#v3channels"
                  aria-label="Apple Podcasts"
                >
                  <ApplePodcastsIcon size={36} />
                  <span>
                    <span className="ft-chan-name">Apple Podcasts</span>
                    <span className="ft-chan-handle">[Nombre del podcast]</span>
                  </span>
                </a>
                <a className="ft-chan" href="#v3channels" aria-label="Instagram">
                  <InstagramIcon size={36} />
                  <span>
                    <span className="ft-chan-name">Instagram</span>
                    <span className="ft-chan-handle">[@galene]</span>
                  </span>
                </a>
              </div>

              <nav aria-label="Ayuda" className="ft-nav">
                <p className="ft-h">Ayuda</p>
                <a href="mailto:hola@galenerituals.com">hola@galenerituals.com</a>
                <a href="mailto:soporte@galenerituals.com">
                  soporte@galenerituals.com
                </a>
                <Link href="/privacy">Privacidad</Link>
                <Link href="/terminos">Términos</Link>
                <Link href="/claim">Reclamar compra</Link>
              </nav>
            </div>

            <div className="ft-bottom">
              <p className="ft-legal">
                © 2026 [Razón social de la LLC]. Galene acompaña, no diagnostica.
                Si tomas medicamentos para dormir, habla con tu médica antes de
                cambiar algo.
              </p>
              <p className="ft-lang">
                <a href="#v3top" className="ft-lang-active">
                  ES
                </a>{" "}
                ·{" "}
                <a href="#v3top" className="ft-lang-muted">
                  EN
                </a>
              </p>
            </div>
          </div>
        </footer>
      </RibbonLayer>
    </main>
  );
}
