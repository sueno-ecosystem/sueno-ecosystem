"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { localizePath, type Locale } from "@/lib/i18n";

export function AccountClient({
  initialDisplayName,
  initialLocale,
  initialMarketingOptIn,
  email,
  lastSignInAt = null,
  isFounder,
  membershipEnabled = false,
  locale = "es",
}: {
  initialDisplayName: string;
  initialLocale: "es" | "en";
  initialMarketingOptIn: boolean;
  email: string;
  lastSignInAt?: string | null;
  isFounder: boolean;
  membershipEnabled?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === "en";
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
      router.push(localizePath("/join", locale));
      router.refresh();
    }
  }

  return (
    <div className="pg">
      <div className="pg-account-grid">
        <nav
          className="pg-hide-sm pg-account-nav"
          aria-label={isEn ? "My account" : "Mi cuenta"}
        >
          <a href="#m">{isEn ? "Account" : "Cuenta"}</a>
          <Link href={localizePath("/account/pedidos", locale)}>
            {isEn ? "Orders" : "Pedidos"}
          </Link>
          <a href="#d">{isEn ? "My details" : "Mis datos"}</a>
          <a href="#p">{isEn ? "Privacy" : "Privacidad"}</a>
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="pg-account-signout"
          >
            {signingOut
              ? isEn
                ? "Signing out…"
                : "Cerrando sesión…"
              : isEn
                ? "Sign out"
                : "Cerrar sesión"}
          </button>
        </nav>

        <main>
          <h1 className="pg-serif pg-account-h1">
            {savedName
              ? isEn
                ? `Hello, ${savedName}.`
                : `Hola, ${savedName}.`
              : isEn
                ? "Your account."
                : "Tu cuenta."}
          </h1>

          <section id="m" className="pg-night pg-account-hero">
            <div className="pg-account-hero-grid">
              <div>
                {membershipEnabled ? (
                  <>
                    <p className="pg-cap pg-cap-muted-night">
                      {isEn ? "Your membership" : "Tu membresía"}
                    </p>
                    <h2 className="pg-serif pg-account-h2-hero">
                      {isFounder
                        ? isEn
                          ? "Active"
                          : "Activa"
                        : isEn
                          ? "No active membership"
                          : "Sin membresía activa"}
                    </h2>
                    <p className="pg-account-hero-lead">
                      {isFounder
                        ? isEn
                          ? "You have access to Galene videos, community, and exclusive episodes."
                          : "Tienes acceso a los videos, comunidad y episodios exclusivos de Galene."
                        : isEn
                          ? "If you placed an order with this email, you can link it to your account."
                          : "Si pagaste la preventa o un pedido, puedes unirlo a tu cuenta con el mismo correo."}
                    </p>
                    <div className="pg-account-store-btns">
                      {isFounder ? (
                        <Link className="btn-night" href={localizePath("/inicio", locale)}>
                          {isEn ? "Go to home" : "Ir a mi inicio"}
                        </Link>
                      ) : (
                        <>
                          <Link className="btn-night" href={localizePath("/claim", locale)}>
                            {isEn ? "Claim purchase" : "Reclamar compra"}
                          </Link>
                          <Link className="btn-night" href={localizePath("/inicio", locale)}>
                            {isEn ? "Explore Galene" : "Explorar Galene"}
                          </Link>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="pg-cap pg-cap-muted-night">
                      {isEn ? "Your account" : "Tu cuenta"}
                    </p>
                    <h2 className="pg-serif pg-account-h2-hero">
                      {isEn ? "Free account" : "Cuenta gratuita"}
                    </h2>
                    <p className="pg-account-hero-lead">
                      {isEn
                        ? "You have open access to all Galene videos, essays, episodes, and community discussions."
                        : "Tienes acceso abierto a todos los videos, escritos, episodios y comentarios de Galene."}
                    </p>
                    <div className="pg-account-store-btns">
                      <Link className="btn-night" href={localizePath("/inicio", locale)}>
                        {isEn ? "Go to home" : "Ir a mi inicio"}
                      </Link>
                      <Link
                        className="btn-night"
                        href={localizePath("/account/pedidos", locale)}
                      >
                        {isEn ? "View my orders" : "Ver mis pedidos"}
                      </Link>
                    </div>
                  </>
                )}
              </div>

              <div className="pg-hide-sm">
                <div aria-hidden="true" className="pg-ring-lockup pg-account-ring-box">
                  <Image
                    src="/brand/galene-ring.webp"
                    alt=""
                    width={1670}
                    height={975}
                    unoptimized
                    decoding="async"
                    className="pg-ring-img"
                  />
                  <div className="pg-ring-ln-l" />
                  <div className="pg-ring-ln-r" />
                  <div className="pg-ring-joint pg-ring-joint-l" />
                  <div className="pg-ring-joint pg-ring-joint-r" />
                </div>
              </div>
            </div>
          </section>

          <section className="pg-card pg-account-card">
            <div className="pg-account-pay-row">
              <div>
                <h2 className="pg-serif">
                  {isEn ? "Payments and receipts" : "Pagos y recibos"}
                </h2>
                <p className="pg-account-pay-sub">
                  {isEn
                    ? "Your payments are processed securely by Stripe. Receipts are sent directly to your email."
                    : "Tus pagos los gestiona Stripe. Ahí ves recibos, cambias tu tarjeta o cancelas."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPortalNote(true)}
                className="btn-day"
              >
                {isEn ? "Manage payments" : "Gestionar pagos"}
              </button>
            </div>
            {portalNote && (
              <p className="pg-fine" style={{ margin: "14px 0 0" }}>
                {isEn
                  ? "For any billing questions or changes, write to us at "
                  : "Para cualquier cambio o duda sobre pagos, escríbenos a "}
                <a href="mailto:soporte@galenesleep.com">
                  soporte@galenesleep.com
                </a>
                .
              </p>
            )}
          </section>

          <section id="d" className="pg-card pg-account-card">
            <h2 className="pg-serif">{isEn ? "My details" : "Mis datos"}</h2>
            <dl className="pg-account-dl">
              <dt>{isEn ? "Name" : "Nombre"}</dt>
              <dd>
                <form
                  onSubmit={(e) => void handleSaveName(e)}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={40}
                    autoComplete="given-name"
                    placeholder={isEn ? "Optional" : "Opcional"}
                    aria-label={isEn ? "Your name" : "Tu nombre"}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="rounded-lg border border-[#D9D2C5] bg-white px-3 py-1.5 text-sm text-[#1F2340] outline-none focus:border-[#B8893E]"
                  />
                  <button
                    type="submit"
                    disabled={nameSaving}
                    className="pg-lang-btn is-active"
                  >
                    {nameSaving
                      ? isEn
                        ? "Saving…"
                        : "Guardando…"
                      : isEn
                        ? "Save"
                        : "Guardar"}
                  </button>
                  {nameStatus && <span className="pg-fine">{nameStatus}</span>}
                </form>
                <p className="pg-fine" style={{ margin: "6px 0 0" }}>
                  {isEn
                    ? "When you comment in the community, we only show your first name (or “Member” if left blank)."
                    : "Si comentas en la comunidad, solo mostramos tu primer nombre (o “Miembro” si lo dejas vacío)."}
                </p>
              </dd>

              <dt>{isEn ? "Email" : "Correo"}</dt>
              <dd>
                <span className="pg-ph">{email}</span>
              </dd>

              {lastSignInAt && (
                <>
                  <dt>{isEn ? "Last sign-in" : "Último acceso"}</dt>
                  <dd className="text-sm text-[#5A6B7E]">
                    {new Intl.DateTimeFormat(isEn ? "en-US" : "es-CO", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(lastSignInAt))}
                  </dd>
                </>
              )}

              <dt>{isEn ? "Language" : "Idioma"}</dt>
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

              <dt>{isEn ? "Galene emails" : "Correos de Galene"}</dt>
              <dd className="pg-account-consent-dd">
                <button
                  type="button"
                  role="switch"
                  aria-checked={consent}
                  aria-label={isEn ? "Receive Galene emails" : "Recibir correos de Galene"}
                  onClick={() => void handleConsentToggle()}
                  className="pg-switch-hit"
                >
                  <span className={`pg-switch-track ${consent ? "is-on" : ""}`}>
                    <span className="pg-switch-knob" />
                  </span>
                </button>
                <span>{consent ? (isEn ? "Yes" : "Sí") : "No"}</span>
              </dd>
            </dl>
          </section>

          <section id="p" className="pg-card pg-account-card">
            <h2 className="pg-serif">{isEn ? "Privacy" : "Privacidad"}</h2>
            <p className="pg-account-privacy-lead">
              {isEn
                ? "Your 4am Journal lives only on your phone. We never store it and cannot read it."
                : "Tu Diario de las 4am vive solo en tu teléfono. No lo guardamos ni podemos leerlo."}
            </p>
            <div className="pg-account-privacy-actions">
              <a
                href="/api/account/export"
                download="galene-datos.json"
                className="pg-link"
              >
                {isEn ? "Download my data" : "Descargar mis datos"}
              </a>
              {!confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="pg-link pg-account-danger-link"
                >
                  {isEn ? "Delete my account" : "Eliminar mi cuenta"}
                </button>
              )}
            </div>

            {confirmDelete && (
              <div className="pg-delete-box">
                <p>
                  {isEn
                    ? "Your account and personal data will be deleted. Receipts remain anonymized as required by accounting law. This cannot be undone."
                    : "Se borrarán tu cuenta y tus datos. Tus recibos se conservan de forma anónima por obligación contable. Esto no se puede deshacer."}
                </p>
                <div className="pg-delete-actions">
                  <button
                    type="button"
                    onClick={() => setDeleteNote(true)}
                    className="btn-day pg-delete-confirm-btn"
                  >
                    {isEn ? "Permanently delete" : "Eliminar definitivamente"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDelete(false);
                      setDeleteNote(false);
                    }}
                    className="pg-link"
                  >
                    {isEn ? "Cancel" : "Cancelar"}
                  </button>
                </div>
                {deleteNote && (
                  <p className="pg-fine" style={{ marginTop: "12px" }}>
                    {isEn
                      ? "To confirm permanent deletion, email us from your account address at "
                      : "Para confirmar el borrado definitivo, escríbenos desde tu correo a "}
                    <a href="mailto:soporte@galenesleep.com">
                      soporte@galenesleep.com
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
              {signingOut
                ? isEn
                  ? "Signing out…"
                  : "Cerrando sesión…"
                : isEn
                  ? "Sign out"
                  : "Cerrar sesión"}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
