import Image from "next/image";
import Link from "next/link";
import { WaitlistForm } from "@/components/WaitlistForm";
import {
  ApplePodcastsIcon,
  InstagramIcon,
  YouTubeIcon,
} from "@/components/v3/PlatformIcons";
import "@/app/v3.css";

export function FooterV3({ withDusk = false }: { withDusk?: boolean }) {
  return (
    <>
      {withDusk && <div aria-hidden="true" className="v3-dusk" />}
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
              <Link href="/">Inicio</Link>
              <Link href="/tienda">Tienda</Link>
              <Link href="/join">Entrar / Registrarse</Link>
              <Link href="/#v3faq">Preguntas</Link>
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
              <a href="mailto:support@galenerituals.com">
                support@galenerituals.com
              </a>
              <Link href="/privacy">Privacidad</Link>
              <Link href="/terminos">Términos</Link>
              <Link href="/claim">Reclamar compra</Link>
            </nav>
          </div>

          <div className="ft-bottom">
            <p className="ft-legal">
              © 2026 Galene. Galene acompaña, no diagnostica. Si tomas
              medicamentos para dormir, habla con tu médica antes de cambiar
              algo.
            </p>
            <p className="ft-lang">
              <span className="ft-lang-active">ES</span>
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
