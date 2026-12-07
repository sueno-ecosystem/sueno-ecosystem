"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GaleneRingIntro } from "@/components/GaleneRingIntro";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setStatus("loading");
    setError(null);

    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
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

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#101325] px-4 py-10 text-[#F6F1E9]">
      {/* Subtle warm Galene glow behind ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 h-[360px] w-[360px] rounded-full bg-[#B8893E]/15 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Animated Landing Hero Ring */}
        <div className="flex flex-col items-center">
          <GaleneRingIntro maxWidth={280} priority />
          <p className="mt-4 text-xs font-semibold tracking-[0.32em] text-[#E9CD92]">
            GALENE · ADMIN
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-[#2B3154] bg-[#161A31]/90 p-7 shadow-2xl backdrop-blur-md sm:p-8">
          <h1 className="font-serif text-2xl leading-snug text-[#F6F1E9]">
            Bienvenida de vuelta
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#C9CFD6]">
            Ingresa tu correo y te enviaremos un enlace mágico para entrar al panel.
          </p>

          {!configured ? (
            <div className="mt-6 rounded-xl border border-[#2B3154] bg-[#101325] p-4 text-xs leading-relaxed text-[#C9CFD6]">
              Supabase no configurado. Define{" "}
              <code className="font-mono text-[#F6F1E9]">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
              <code className="font-mono text-[#F6F1E9]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> en{" "}
              <code className="font-mono text-[#F6F1E9]">apps/admin/.env.local</code>.
            </div>
          ) : status === "sent" ? (
            <div className="mt-6 rounded-xl border border-[#B8893E]/40 bg-[#B8893E]/10 p-4 text-sm leading-relaxed text-[#F6F1E9]">
              Revisa <span className="font-semibold text-[#E9CD92]">{email}</span> y haz clic en el
              enlace para ingresar.
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-xs font-medium text-[#C9CFD6]">
                  Correo electrónico
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-lg border border-[#2B3154] bg-[#101325] px-3.5 text-sm text-[#F6F1E9] placeholder:text-[#7E879D] focus:border-[#E9CD92] focus:outline-none focus:ring-2 focus:ring-[#E9CD92]/20"
                />
              </div>

              {status === "error" && error && (
                <p className="text-xs text-red-400">{error}</p>
              )}

              <button
                type="submit"
                disabled={status === "loading"}
                className="h-11 w-full rounded-lg bg-[#E9CD92] px-4 text-sm font-semibold text-[#161A31] transition hover:bg-[#F3DEB1] disabled:opacity-60"
              >
                {status === "loading" ? "Enviando enlace…" : "Enviar enlace mágico"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
