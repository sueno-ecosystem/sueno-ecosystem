import Image from "next/image";
import Link from "next/link";
import { WaitlistForm } from "@/components/WaitlistForm";
import { LocaleToggle } from "@/components/shared/LocaleToggle";
import {
  ApplePodcastsIcon,
  InstagramIcon,
  YouTubeIcon,
} from "@/components/v3/PlatformIcons";
import { localizePath, type Locale } from "@/lib/i18n";
import "@/app/v3.css";

export function FooterV3({
  withDusk = false,
  locale = "es",
}: {
  withDusk?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === "en";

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
                  decoding="async"
                  className="ft-ring-img"
                />
                <div className="ft-ring-ln ft-ring-ln-l" />
                <div className="ft-ring-ln ft-ring-ln-r" />
                <div className="ft-ring-joint ft-ring-joint-l" />
                <div className="ft-ring-joint ft-ring-joint-r" />
              </div>
            </div>

            <div className="ft-form-col">
              <p className="v3-footer-claim">
                {isEn
                  ? "Calm nights. Whole days."
                  : "Noches en calma. Días enteros."}
              </p>
              <p className="v3-footer-sub">
                {isEn
                  ? "We will let you know when the app opens. One email, no noise."
                  : "Te avisamos cuando abra la app. Un correo, sin ruido."}
              </p>
              <div className="v3-footer-wl">
                <WaitlistForm variant="v3" locale={locale} />
              </div>
            </div>
          </div>

          <div aria-hidden="true" className="ft-divider" />

          <div className="ft-grid">
            <div>
              <p className="ft-brand">GALENE</p>
              <p className="ft-brand-note">
                {isEn
                  ? "A long life is built night by night, in calm."
                  : "Una vida larga se construye noche a noche, en calma."}
              </p>
            </div>

            <nav aria-label={isEn ? "Explore" : "Explora"} className="ft-nav">
              <p className="ft-h">{isEn ? "Explore" : "Explora"}</p>
              <Link href={localizePath("/", locale)}>
                {isEn ? "Home" : "Inicio"}
              </Link>
              <Link href={localizePath("/tienda", locale)}>
                {isEn ? "Store" : "Tienda"}
              </Link>
              <Link href={localizePath("/join", locale)}>
                {isEn ? "Sign in / Join" : "Entrar / Registrarse"}
              </Link>
              <Link href={localizePath("/#v3faq", locale)}>
                {isEn ? "FAQ" : "Preguntas"}
              </Link>
            </nav>

            <div id="v3channels">
              <p className="ft-h">{isEn ? "Listen" : "Escúchala"}</p>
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
                  <span className="ft-chan-handle">
                    {isEn ? "[Podcast name]" : "[Nombre del podcast]"}
                  </span>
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

            <nav aria-label={isEn ? "Help" : "Ayuda"} className="ft-nav">
              <p className="ft-h">{isEn ? "Help" : "Ayuda"}</p>
              <a href="mailto:hola@galenesleep.com">hola@galenesleep.com</a>
              <a href="mailto:soporte@galenesleep.com">
                soporte@galenesleep.com
              </a>
              <Link href={localizePath("/privacy", locale)}>
                {isEn ? "Privacy" : "Privacidad"}
              </Link>
              <Link href={localizePath("/terminos", locale)}>
                {isEn ? "Terms" : "Términos"}
              </Link>
            </nav>
          </div>

          <div className="ft-bottom">
            <p className="ft-legal">
              {isEn
                ? "© 2026 Galene. Galene accompanies, never diagnoses. If you take sleep medication, speak with your doctor before changing anything."
                : "© 2026 Galene. Galene acompaña, no diagnostica. Si tomas medicamentos para dormir, habla con tu médica antes de cambiar algo."}
            </p>
            <div className="ft-lang">
              <LocaleToggle locale={locale} variant="night" />
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
