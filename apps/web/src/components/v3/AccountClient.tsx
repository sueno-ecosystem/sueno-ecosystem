"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";

export function AccountClient({
  initialDisplayName,
  initialLocale,
  initialMarketingOptIn,
  email,
  lastSignInAt = null,
  isFounder,
  membershipEnabled = false,
}: {
  initialDisplayName: string;
  initialLocale: "es" | "en";
  initialMarketingOptIn: boolean;
  email: string;
  lastSignInAt?: string | null;
  isFounder: boolean;
  membershipEnabled?: boolean;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savedName, setSavedName] = useState(initialDisplayName);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameStatus, setNameStatus] = useState<string | null>(null);
  const [lang, setLang] = useState<"es" | "en">(initialLocale);
  const [consent, setConsent] = useState(initialMarketingOptIn);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [portalNote, setPortalNote] = useState(false);
  const [deleteNote, setDeleteNote] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function saveProfilePatch(patch: {
    display_name?: string | null;
    locale?: "es" | "en";
    marketing_opt_in?: boolean;
  }) {
    const res = await fetch("/api/profile/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    return res.ok;
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameSaving(true);
    setNameStatus(null);
    const trimmed = displayName.trim().slice(0, 40);
    const ok = await saveProfilePatch({ display_name: trimmed || null });
    setNameSaving(false);
    if (ok) {
      setDisplayName(trimmed);
      setSavedName(trimmed);
      setNameStatus("Guardado.");
      router.refresh();
    } else {
      setNameStatus("No pudimos guardar tu nombre. Intenta de nuevo.");
    }
  }

  async function handleLocaleChange(next: "es" | "en") {
    setLang(next);
    await saveProfilePatch({ locale: next });
  }

  async function handleConsentToggle() {
    const next = !consent;
    setConsent(next);
    await saveProfilePatch({ marketing_opt_in: next });
  }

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
          <Link href="/account/pedidos">Pedidos</Link>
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
            {savedName ? `Hola, ${savedName}.` : "Tu cuenta."}
          </h1>

          <section id="m" className="pg-night pg-account-hero">
            <div className="pg-account-hero-grid">
              <div>
                {membershipEnabled ? (
                  <>
                    <p className="pg-cap pg-cap-muted-night">Tu membresía</p>
                    <h2 className="pg-serif pg-account-h2-hero">
                      {isFounder ? "Activa" : "Sin membresía activa"}
                    </h2>
                    <p className="pg-account-hero-lead">
                      {isFounder
                        ? "Tienes acceso a los videos, comunidad y episodios exclusivos de Galene."
                        : "Si pagaste la preventa o un pedido, puedes unirlo a tu cuenta con el mismo correo."}
                    </p>
                    <div className="pg-account-store-btns">
                      {isFounder ? (
                        <Link className="btn-night" href="/inicio">
                          Ir a mi inicio
                        </Link>
                      ) : (
                        <>
                          <Link className="btn-night" href="/claim">
                            Reclamar compra
                          </Link>
                          <Link className="btn-night" href="/inicio">
                            Explorar Galene
                          </Link>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="pg-cap pg-cap-muted-night">Tu cuenta</p>
                    <h2 className="pg-serif pg-account-h2-hero">Cuenta gratuita</h2>
                    <p className="pg-account-hero-lead">
                      Tienes acceso abierto a todos los videos, escritos, episodios y comentarios de
                      Galene.
                    </p>
                    <div className="pg-account-store-btns">
                      <Link className="btn-night" href="/inicio">
                        Ir a mi inicio
                      </Link>
                      <Link className="btn-night" href="/account/pedidos">
                        Ver mis pedidos
                      </Link>
                    </div>
                  </>
                )}
              </div>

              <div className="pg-hide-sm">
                <div aria-hidden="true" className="pg-ring-lockup pg-account-ring-box">
                  <Image
                    src="/galene-ring.webp"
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
                <a href="mailto:support@galenerituals.com">
                  support@galenerituals.com
                </a>
                .
              </p>
            )}
          </section>

          <section id="d" className="pg-card pg-account-card">
            <h2 className="pg-serif">Mis datos</h2>
            <dl className="pg-account-dl">
              <dt>Nombre</dt>
              <dd>
                <form
                  onSubmit={(e) => void handleSaveName(e)}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={40}
                    autoComplete="given-name"
                    placeholder="Opcional"
                    aria-label="Tu nombre"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="rounded-lg border border-[#D9D2C5] bg-white px-3 py-1.5 text-sm text-[#1F2340] outline-none focus:border-[#B8893E]"
                  />
                  <button
                    type="submit"
                    disabled={nameSaving}
                    className="pg-lang-btn is-active"
                  >
                    {nameSaving ? "Guardando…" : "Guardar"}
                  </button>
                  {nameStatus && <span className="pg-fine">{nameStatus}</span>}
                </form>
                <p className="pg-fine" style={{ margin: "6px 0 0" }}>
                  Si comentas en la comunidad, solo mostramos tu primer nombre (o “Miembro” si lo dejas vacío).
                </p>
              </dd>

              <dt>Correo</dt>
              <dd>
                <span className="pg-ph">{email}</span>
              </dd>

              {lastSignInAt && (
                <>
                  <dt>Último acceso</dt>
                  <dd className="text-sm text-[#5A6B7E]">
                    {new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(lastSignInAt))}
                  </dd>
                </>
              )}

              <dt>Idioma</dt>
              <dd className="pg-account-lang-dd">
                <button
                  type="button"
                  onClick={() => void handleLocaleChange("es")}
                  aria-pressed={lang === "es"}
                  className={`pg-lang-btn ${lang === "es" ? "is-active" : ""}`}
                >
                  Español
                </button>
                <button
                  type="button"
                  onClick={() => void handleLocaleChange("en")}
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
                  onClick={() => void handleConsentToggle()}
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
                    <a href="mailto:support@galenerituals.com">
                      support@galenerituals.com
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
