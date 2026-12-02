"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AppleLogoIcon, GoogleGIcon } from "@/components/v3/PlatformIcons";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { createClient } from "@/lib/supabase/client";

export function JoinClient({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError: boolean;
}) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [loading, setLoading] = useState<"idle" | "magic" | "apple" | "google">("idle");
  const [error, setError] = useState<string | null>(
    initialError ? "No pudimos completar el acceso. Intenta de nuevo." : null
  );

  useEffect(() => {
    if (!sent || countdown <= 0) return;
    const id = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [sent, countdown]);

  async function handleOAuth(provider: "apple" | "google") {
    setError(null);
    setLoading(provider);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        nextPath
      )}`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (authError) throw authError;
    } catch {
      setError("No pudimos abrir el acceso con este proveedor. Intenta con tu correo.");
      setLoading("idle");
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading("magic");
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), next: nextPath }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error ?? "No pudimos enviar el enlace.");
      setSent(true);
      setCountdown(60);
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

  return (
    <div className="pg pg-join-split">
      <section className="pg-join-left">
        <PageHeaderV3 hideNav />
        <div className="pg-join-body">
          <div className="pg-join-inner">
            {!sent ? (
              <>
                <h1 className="pg-serif pg-join-h1">Entra a Galene.</h1>
                <p className="pg-join-sub">
                  Sin contraseñas. Entra con Apple, con Google o con un enlace a tu correo.
                </p>

                <div className="pg-oauth-group">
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
                  </button>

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
                  </button>
                </div>

                <p className="pg-or">o con tu correo</p>

                <form onSubmit={handleMagicLink}>
                  <label className="pg-field">
                    <span className="pg-field-label">Correo</span>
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

                  <div
                    className="pg-turn"
                    aria-label="Verificación anti-bots (Cloudflare Turnstile)"
                  >
                    <span className="pg-turn-box" aria-hidden="true" />
                    <span>Verificando que no eres un robot</span>
                  </div>

                  {error && <p className="pg-join-error">{error}</p>}

                  <button
                    type="submit"
                    disabled={loading !== "idle"}
                    className="btn-day pg-join-submit"
                  >
                    {loading === "magic" ? "Enviando enlace…" : "Enviarme el enlace"}
                  </button>
                </form>

                <p className="pg-fine pg-join-presale-note">
                  ¿Pagaste la preventa? Entra con el mismo correo con el que pagaste y
                  reclamamos tu lugar de fundadora.
                </p>
                <p className="pg-fine pg-join-legal">
                  Al continuar aceptas los <Link href="/#v3top">Términos</Link> y la{" "}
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
                  ¿No llega? Revisa la carpeta de spam o promociones. Puedes pedir otro en{" "}
                  <span style={{ color: "#1F2340", fontVariantNumeric: "tabular-nums" }}>
                    {mm}:{ss}
                  </span>
                  .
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

      <aside className="pg-night pg-hide-sm pg-join-aside">
        <div className="pg-join-art">
          <div aria-hidden="true" className="jx">
            <Image
              src="/brand/galene-ring.webp"
              alt=""
              width={1670}
              height={975}
              priority
              unoptimized
              className="pg-ring-img jx-ring"
            />
            <div className="jx-ln jx-l" />
            <div className="jx-ln jx-r" />
            <div className="jx-head jx-hl" />
            <div className="jx-head jx-hr" />
            <div className="jx-flame jx-flame-l" />
            <div className="jx-flame jx-flame-r" />
          </div>
        </div>
        <p className="pg-serif jx-quote">“Una noche a la vez.”</p>
        <p className="pg-cap jx-sub">Galene acompaña, no diagnostica</p>
      </aside>
    </div>
  );
}
