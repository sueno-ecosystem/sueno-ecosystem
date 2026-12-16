"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GaleneRingIntro } from "@/components/GaleneRingIntro";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "google" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  useEffect(() => {
    if (!configured || typeof window === "undefined") return;
    const rawHash = window.location.hash;
    if (!rawHash || rawHash.length <= 1) return;

    const hashParams = new URLSearchParams(rawHash.slice(1));
    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");
    const hashError = hashParams.get("error_description") || hashParams.get("error");

    if (hashError && !accessToken) {
      window.history.replaceState(null, "", window.location.pathname);
      queueMicrotask(() => {
        setStatus("error");
        setError("El enlace expiró o ya fue usado. Solicita uno nuevo o entra con Google.");
      });
      return;
    }

    if (!accessToken || !refreshToken) return;

    let cancelled = false;
    const supabase = createClient();
    void supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error: sessionError }) => {
        if (cancelled) return;
        window.history.replaceState(null, "", window.location.pathname);
        if (sessionError) {
          setStatus("error");
          setError("No se pudo iniciar sesión desde este enlace. Intenta de nuevo.");
          return;
        }
        router.replace("/");
        router.refresh();
      });

    return () => {
      cancelled = true;
    };
  }, [configured, router]);

  async function signInWithGoogle() {
    if (!configured) return;
    setStatus("google");
    setError(null);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) throw authError;
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "No se pudo abrir el acceso con Google."
      );
    }
  }

  async function sendMagicLink(targetEmail: string) {
    if (!configured) return;
    const trimmed = targetEmail.trim();
    if (!trimmed) return;

    setStatus("loading");
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) throw authError;
      setStatus("sent");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "No se pudo enviar el enlace de acceso.");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await sendMagicLink(email);
  }

  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-[#FBF8F3] text-[#1F2340] lg:grid-cols-12">
      {/* Left: Midnight Editorial Hero with Big Animated Galene Ring */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-[#101325] px-8 py-10 text-[#F6F1E9] sm:px-12 sm:py-12 lg:col-span-7 lg:px-16 lg:py-14">
        {/* Warm ambient glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#B8893E]/14 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-[340px] w-[340px] rounded-full bg-[#1F2547]/80 blur-3xl"
        />

        {/* Top signature */}
        <div className="relative z-10 flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[#E9CD92]">
            Galene · Panel Editorial
          </p>
          <span className="hidden rounded-full border border-[#2B3154] bg-[#161A31]/80 px-3 py-1 text-[11px] tracking-wide text-[#C9CFD6] sm:inline-flex">
            La casa del descanso femenino
          </span>
        </div>

        {/* Center: Big Ring + Brand Copy */}
        <div className="relative z-10 my-10 flex flex-col items-center text-center lg:my-0">
          <div className="flex w-full justify-center">
            <GaleneRingIntro maxWidth={560} priority />
          </div>

          <h1 className="mt-8 font-serif text-3xl font-medium leading-[1.12] tracking-tight text-[#F6F1E9] sm:text-4xl lg:text-[44px]">
            Noches en calma. Días enteros.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#C9CFD6] sm:text-[15px]">
            Desde este espacio cuidamos el Diario de las 4am, las piezas hechas en Colombia de{" "}
            <span className="text-[#F6F1E9]">Galene Atelier</span> y cada entrega de{" "}
            <span className="text-[#F6F1E9]">La Selección</span>.
          </p>
        </div>

        {/* Bottom quiet metadata */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#232946] pt-6 text-xs text-[#9AA3B8]">
          <span>Diario de las 4am · Galene Atelier · La Selección</span>
          <span className="tracking-[0.18em] uppercase text-[#C9CFD6]/75">Bogotá · Nueva York</span>
        </div>
      </section>

      {/* Right: Warm Marfil Login Column */}
      <section className="flex flex-col justify-center bg-[#FBF8F3] px-6 py-12 sm:px-12 lg:col-span-5 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8A6528]">
            Acceso privado
          </p>
          <h2 className="mt-2 font-serif text-3xl font-medium leading-tight text-[#1F2340] sm:text-[34px]">
            Bienvenida de vuelta
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5A6B7E]">
            Ingresa el correo de tu cuenta del equipo y te enviaremos un enlace seguro de un solo
            uso para entrar al panel.
          </p>

          {!configured ? (
            <div className="mt-8 rounded-2xl border border-[#E6E0D6] bg-[#F4EFE6] p-5 text-xs leading-relaxed text-[#5A6B7E]">
              Supabase no está configurado. Define{" "}
              <code className="font-mono text-[#1F2340]">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
              <code className="font-mono text-[#1F2340]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> en{" "}
              <code className="font-mono text-[#1F2340]">apps/admin/.env.local</code>.
            </div>
          ) : status === "sent" ? (
            <div className="mt-8 space-y-5 rounded-2xl border border-[#D8C5A0] bg-[#F4EFE6] p-6">
              <div className="flex items-start gap-3.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#8A6528]" />
                <div>
                  <p className="text-sm font-semibold text-[#1F2340]">Enlace enviado</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#5A6B7E]">
                    Revisa <span className="font-semibold text-[#1F2340]">{email}</span> y haz clic
                    en el enlace para entrar. Si no aparece en un minuto, revisa tu carpeta de
                    correo no deseado.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void sendMagicLink(email)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] transition hover:bg-[#23284A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reenviar enlace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setError(null);
                  }}
                  className="inline-flex h-10 items-center rounded-lg border border-[#DDD5C7] bg-[#FBF8F3] px-4 text-xs font-medium text-[#1F2340] transition hover:bg-[#EFE7D9]"
                >
                  Usar otro correo
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-8 space-y-5">
              <button
                type="button"
                disabled={status === "loading" || status === "google"}
                onClick={() => void signInWithGoogle()}
                className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#DDD5C7] bg-white px-5 text-sm font-semibold text-[#1F2340] shadow-xs transition hover:border-[#B8893E] hover:bg-[#FBF8F3] disabled:opacity-60"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
                  />
                  <path
                    fill="#34A853"
                    d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M3.97 10.72a5.41 5.41 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"
                  />
                  <path
                    fill="#EA4335"
                    d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A8.96 8.96 0 0 0 9 0 9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
                  />
                </svg>
                <span>
                  {status === "google" ? "Abriendo Google…" : "Continuar con Google"}
                </span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E6E0D6]" />
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8E98A8]">
                  o con tu correo
                </span>
                <div className="h-px flex-1 bg-[#E6E0D6]" />
              </div>

              <form onSubmit={onSubmit} className="space-y-5">
                <div className="space-y-2">
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#5A6B7E]"
                  >
                    Correo electrónico
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A6B7E]" />
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="nombre@galenesleep.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[#DDD5C7] bg-white pl-10 pr-4 text-sm text-[#1F2340] placeholder:text-[#8E98A8] transition focus:border-[#B8893E] focus:outline-none focus:ring-2 focus:ring-[#B8893E]/20"
                    />
                  </div>
                </div>

                {status === "error" && error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={status === "loading" || status === "google"}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#161A31] px-5 text-sm font-semibold text-[#F6F1E9] shadow-sm transition hover:bg-[#23284A] disabled:opacity-60"
                >
                  <span>{status === "loading" ? "Enviando enlace…" : "Enviar enlace de acceso"}</span>
                  {status !== "loading" && <ArrowRight className="h-4 w-4 text-[#E9CD92]" />}
                </button>
              </form>
            </div>
          )}

          <div className="mt-8 border-t border-[#E6E0D6] pt-6 text-xs leading-relaxed text-[#5A6B7E]">
            Acceso exclusivo para administradoras y editoras autorizadas de Galene. Sin contraseñas:
            cada sesión se valida con tu correo.
          </div>
        </div>
      </section>
    </div>
  );
}
