"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";

export function AccountClient({
  displayName,
  email,
  isFounder,
}: {
  displayName: string;
  email: string;
  isFounder: boolean;
}) {
  const router = useRouter();
  const [lang, setLang] = useState<"es" | "en">("es");
  const [consent, setConsent] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [portalNote, setPortalNote] = useState(false);
  const [deleteNote, setDeleteNote] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } finally {
      router.push("/join");
      router.refresh();
    }
  }

  return (
    <div className="pg">
      <PageHeaderV3 />
      <div className="pg-account-grid">
        <nav className="pg-hide-sm pg-account-nav" aria-label="Mi cuenta">
          <a href="#m">Membresía</a>
          <a href="#d">Mis datos</a>
          <a href="#p">Privacidad</a>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="pg-account-signout"
          >
            {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </nav>

        <main>
          <h1 className="pg-serif pg-account-h1">
            Hola,{" "}
            {displayName ? (
              displayName
            ) : (
              <span className="pg-ph">[Nombre]</span>
            )}
            .
          </h1>

          <section id="m" className="pg-night pg-account-hero">
            <div className="pg-account-hero-grid">
              <div>
                <p className="pg-cap pg-cap-muted-night">Tu membresía</p>
                <h2 className="pg-serif pg-account-h2-hero">
                  {isFounder ? "Fundadora" : "Sin membresía activa"}
                </h2>
                <p className="pg-account-hero-lead">
                  {isFounder ? (
                    <>
                      Tu acceso empieza el día del lanzamiento y dura{" "}
                      <span className="pg-ph-night">[N] meses</span>. Te
                      avisaremos por correo.
                    </>
                  ) : (
                    "Si pagaste la preventa, puedes unirla a tu cuenta con el mismo correo."
                  )}
                </p>
                <div className="pg-account-store-btns">
                  {isFounder ? (
                    <>
                      <Link className="btn-night" href="/#v3app">
                        Descargar en App Store
                      </Link>
                      <Link className="btn-night" href="/#v3app">
                        Descargar en Google Play
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link className="btn-night" href="/claim">
                        Reclamar preventa
                      </Link>
                      <Link className="btn-night" href="/#v3offer">
                        Ser fundadora
                      </Link>
                    </>
                  )}
                </div>
              </div>

              <div className="pg-hide-sm">
                <div aria-hidden="true" className="pg-ring-lockup pg-account-ring-box">
                  <Image
                    src="/brand/galene-ring.webp"
                    alt=""
                    width={1670}
                    height={975}
                    unoptimized
                    className="pg-ring-img"
                  />
                  <div className="pg-ring-ln-l" />
                  <div className="pg-ring-ln-r" />
                </div>
              </div>
            </div>
          </section>

          <section className="pg-card pg-account-card">
            <div className="pg-account-pay-row">
              <div>
                <h2 className="pg-serif">Pagos y recibos</h2>
                <p className="pg-account-pay-sub">
                  Tus pagos los gestiona Stripe. Ahí ves recibos, cambias tu
                  tarjeta o cancelas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPortalNote(true)}
                className="btn-day"
              >
                Gestionar pagos
              </button>
            </div>
            {portalNote && (
              <p className="pg-fine" style={{ margin: "14px 0 0" }}>
                El portal de pagos estará disponible en cuanto se publique el
                lanzamiento. Para cambios antes del lanzamiento escríbenos a{" "}
                <a href="mailto:soporte@galenerituals.com">
                  soporte@galenerituals.com
                </a>
                .
              </p>
            )}
          </section>

          <section id="d" className="pg-card pg-account-card">
            <h2 className="pg-serif">Mis datos</h2>
            <dl className="pg-account-dl">
              <dt>Correo</dt>
              <dd>
                <span className="pg-ph">{email}</span>
              </dd>

              <dt>País</dt>
              <dd>
                Estados Unidos{" "}
                <span className="pg-fine">· define precios y medios de pago</span>
              </dd>

              <dt>Idioma</dt>
              <dd className="pg-account-lang-dd">
                <button
                  type="button"
                  onClick={() => setLang("es")}
                  aria-pressed={lang === "es"}
                  className={`pg-lang-btn ${lang === "es" ? "is-active" : ""}`}
                >
                  Español
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  aria-pressed={lang === "en"}
                  className={`pg-lang-btn ${lang === "en" ? "is-active" : ""}`}
                >
                  English
                </button>
              </dd>

              <dt>Correos de Galene</dt>
              <dd className="pg-account-consent-dd">
                <button
                  type="button"
                  role="switch"
                  aria-checked={consent}
                  aria-label="Recibir correos de Galene"
                  onClick={() => setConsent((c) => !c)}
                  className="pg-switch-hit"
                >
                  <span className={`pg-switch-track ${consent ? "is-on" : ""}`}>
                    <span className="pg-switch-knob" />
                  </span>
                </button>
                <span>{consent ? "Sí" : "No"}</span>
              </dd>
            </dl>
          </section>

          <section id="p" className="pg-card pg-account-card">
            <h2 className="pg-serif">Privacidad</h2>
            <p className="pg-account-privacy-lead">
              Tu Diario de las 4am vive solo en tu teléfono. No lo guardamos ni
              podemos leerlo.
            </p>
            <div className="pg-account-privacy-actions">
              <a
                href="/api/account/export"
                download="galene-datos.json"
                className="pg-link"
              >
                Descargar mis datos
              </a>
              {!confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="pg-link pg-account-danger-link"
                >
                  Eliminar mi cuenta
                </button>
              )}
            </div>

            {confirmDelete && (
              <div className="pg-delete-box">
                <p>
                  Se borrarán tu cuenta y tus datos. Tus recibos se conservan de
                  forma anónima por obligación contable. Esto no se puede
                  deshacer.
                </p>
                <div className="pg-delete-actions">
                  <button
                    type="button"
                    onClick={() => setDeleteNote(true)}
                    className="btn-day pg-delete-confirm-btn"
                  >
                    Eliminar definitivamente
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteNote(false);
                    }}
                    className="pg-link"
                  >
                    Cancelar
                  </button>
                </div>
                {deleteNote && (
                  <p className="pg-fine" style={{ marginTop: "12px" }}>
                    Para confirmar el borrado definitivo durante la preventa,
                    escríbenos desde tu correo a{" "}
                    <a href="mailto:soporte@galenerituals.com">
                      soporte@galenerituals.com
                    </a>
                    .
                  </p>
                )}
              </div>
            )}
          </section>

          <div className="pg-account-mobile-signout">
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="pg-link"
            >
              {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
