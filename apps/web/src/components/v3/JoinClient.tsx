"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppleLogoIcon, GoogleGIcon } from "@/components/v3/PlatformIcons";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { TurnstileWidget } from "@/components/v3/TurnstileWidget";
import { RingIntro } from "@/components/shared/RingIntro";
import { createClient } from "@/lib/supabase/client";

export function JoinClient({
  nextPath,
  initialError,
  appleEnabled,
  googleEnabled,
  turnstileSiteKey,
  isProduction,
}: {
  nextPath: string | null;
  initialError: boolean;
  appleEnabled: boolean;
  googleEnabled: boolean;
  turnstileSiteKey: string | null;
  isProduction: boolean;
}) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [loading, setLoading] = useState<"idle" | "magic" | "apple" | "google">("idle");
  const lastMethod = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        const saved = localStorage.getItem("galene_last_auth_method");
        return saved === "apple" || saved === "google" || saved === "magic"
          ? saved
          : null;
      } catch {
        return null;
      }
    },
    () => null
  );
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [error, setError] = useState<string | null>(
    initialError ? "No pudimos completar el acceso. Intenta de nuevo." : null
  );

  const hasOAuth = appleEnabled || googleEnabled;
  const turnstileRequired = Boolean(turnstileSiteKey) || isProduction;
  const turnstileBlocked = isProduction && !turnstileSiteKey;

  useEffect(() => {
    if (!sent || countdown <= 0) return;
    const id = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [sent, countdown]);

  function rememberMethod(method: "apple" | "google" | "magic") {
    try {
      localStorage.setItem("galene_last_auth_method", method);
    } catch {
      // ignore storage errors
    }
  }

  async function handleOAuth(provider: "apple" | "google") {
    setError(null);
    setLoading(provider);
    rememberMethod(provider);
    try {
      const supabase = createClient();
      const callbackUrl = nextPath
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
        : `${window.location.origin}/auth/callback`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callbackUrl },
      });
      if (authError) throw authError;
    } catch {
      setError("No pudimos abrir el acceso con este proveedor. Intenta con tu correo.");
      setLoading("idle");
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (turnstileBlocked) {
      setError("La verificación de seguridad no está disponible en este momento.");
      return;
    }
    if (turnstileRequired && !turnstileToken) {
      setError("Completa la verificación antes de continuar.");
      return;
    }

    setError(null);
    setLoading("magic");
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          ...(nextPath ? { next: nextPath } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setTurnstileResetKey((k) => k + 1);
        throw new Error(data.error ?? "No pudimos enviar el enlace.");
      }
      rememberMethod("magic");
      setSent(true);
      setCountdown(60);
      setTurnstileResetKey((k) => k + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos enviar el enlace. Intenta de nuevo."
      );
    } finally {
      setLoading("idle");
    }
  }

  const mm = Math.floor(countdown / 60);
  const ss = String(countdown % 60).padStart(2, "0");

  const subtitle =
    appleEnabled && googleEnabled
      ? "Sin contraseñas. Entra con Apple, con Google o con un enlace a tu correo."
      : appleEnabled
        ? "Sin contraseñas. Entra con Apple o con un enlace a tu correo."
        : googleEnabled
          ? "Sin contraseñas. Entra con Google o con un enlace a tu correo."
          : "Sin contraseñas. Entra con un enlace a tu correo.";

  return (
    <div className="pg pg-join-split">
      <section className="pg-join-left">
        <PageHeaderV3 hideNav />
        <div className="pg-join-body">
          <div className="pg-join-inner">
            {!sent ? (
              <>
                <h1 className="pg-serif pg-join-h1">Entra a Galene.</h1>
                <p className="pg-join-sub">{subtitle}</p>

                {hasOAuth && (
                  <>
                    <div className="pg-oauth-group">
                      {appleEnabled && (
                        <button
                          type="button"
                          disabled={loading !== "idle"}
                          onClick={() => handleOAuth("apple")}
                          className="oauth-btn oauth-apple"
                          aria-label="Continuar con Apple"
                        >
                          <AppleLogoIcon size={18} />
                          <span>
                            {loading === "apple" ? "Abriendo Apple…" : "Continuar con Apple"}
                          </span>
                          {lastMethod === "apple" && (
                            <span className="pg-last-used pg-last-used-dark">Última vez</span>
                          )}
                        </button>
                      )}

                      {googleEnabled && (
                        <button
                          type="button"
                          disabled={loading !== "idle"}
                          onClick={() => handleOAuth("google")}
                          className="oauth-btn oauth-google"
                          aria-label="Continuar con Google"
                        >
                          <GoogleGIcon size={18} />
                          <span>
                            {loading === "google" ? "Abriendo Google…" : "Continuar con Google"}
                          </span>
                          {lastMethod === "google" && (
                            <span className="pg-last-used">Última vez</span>
                          )}
                        </button>
                      )}
                    </div>

                    <p className="pg-or">o con tu correo</p>
                  </>
                )}

                <form onSubmit={handleMagicLink}>
                  <label className="pg-field">
                    <span className="pg-field-label flex items-center gap-2">
                      <span>Correo</span>
                      {lastMethod === "magic" && (
                        <span className="pg-last-used">Última vez</span>
                      )}
                    </span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      placeholder="nombre@correo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>

                  {turnstileSiteKey ? (
                    <TurnstileWidget
                      siteKey={turnstileSiteKey}
                      resetKey={turnstileResetKey}
                      onToken={setTurnstileToken}
                    />
                  ) : turnstileBlocked ? (
                    <p className="pg-join-error">
                      La verificación de seguridad no está disponible en este momento.
                    </p>
                  ) : null}

                  {error && <p className="pg-join-error">{error}</p>}

                  <button
                    type="submit"
                    disabled={
                      loading !== "idle" ||
                      turnstileBlocked ||
                      (turnstileRequired && !turnstileToken)
                    }
                    className="btn-day pg-join-submit"
                  >
                    {loading === "magic" ? "Enviando enlace…" : "Enviarme el enlace"}
                  </button>
                </form>

                <p className="pg-fine pg-join-presale-note">
                  ¿Pagaste la preventa o un pedido? Entra con el mismo correo con el que
                  pagaste y lo unimos a tu cuenta.
                </p>
                <p className="pg-fine pg-join-legal">
                  Al continuar aceptas los <Link href="/terminos">Términos</Link> y la{" "}
                  <Link href="/privacy">Política de privacidad</Link>.
                </p>
              </>
            ) : (
              <>
                <p className="pg-cap pg-join-sent-cap">Enlace enviado</p>
                <h1 className="pg-serif pg-join-h1">Revisa tu correo.</h1>
                <p className="pg-join-sub">
                  Te enviamos un enlace a{" "}
                  <strong style={{ color: "#1F2340", fontWeight: 500 }}>
                    {email || "tu correo"}
                  </strong>
                  . Vence en una hora. Puedes cerrar esta pestaña.
                </p>

                <div className="pg-card pg-join-sent-card">
                  ¿No llega? Revisa la carpeta de spam o promociones.{" "}
                  {countdown > 0 ? (
                    <>
                      Puedes pedir otro en{" "}
                      <span style={{ color: "#1F2340", fontVariantNumeric: "tabular-nums" }}>
                        {mm}:{ss}
                      </span>
                      .
                    </>
                  ) : (
                    <button
                      type="button"
                      className="pg-link"
                      onClick={() => {
                        setSent(false);
                        setError(null);
                      }}
                    >
                      Pedir otro enlace
                    </button>
                  )}
                </div>

                <p style={{ margin: "26px 0 0" }}>
                  <button
                    type="button"
                    className="pg-link"
                    onClick={() => {
                      setSent(false);
                      setError(null);
                    }}
                  >
                    Usar otro correo
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      <aside className="pg-night pg-join-aside">
        <div className="w-full max-w-[250px] md:max-w-[420px]">
          <RingIntro
            maxWidth={420}
            priority
            quote="“Una noche a la vez.”"
            caption="Galene acompaña, no diagnostica"
          />
        </div>
      </aside>
    </div>
  );
}
