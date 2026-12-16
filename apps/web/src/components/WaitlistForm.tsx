"use client";

import { useState } from "react";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { getDistinctId, getOrSaveFirstTouch, track } from "@/lib/analytics";
import type { Locale } from "@/lib/i18n";

export function WaitlistForm({
  variant = "legacy",
  locale = "es",
}: {
  variant?: "legacy" | "v3";
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const isV3 = variant === "v3";
  const fallbackError =
    isV3 && !isEn
      ? "No pudimos guardar tu correo. Intenta de nuevo."
      : "Couldn't save your email. Try again.";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    track("waitlist_submit");
    setState("loading");
    setMessage("");
    try {
      const { utm } = getOrSaveFirstTouch();
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          utm,
          distinct_id: getDistinctId(),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? fallbackError);
      setState("done");
    } catch (err) {
      const msg = err instanceof Error ? err.message : fallbackError;
      track("waitlist_error", { message: msg });
      setResetSignal((n) => n + 1);
      setState("error");
      setMessage(msg);
    }
  }

  if (state === "done") {
    if (isV3) {
      return (
        <p className="v3-wl-done">
          {isEn
            ? "You are on the list. We will email you when the app opens."
            : "Ya estás en la lista. Te avisamos cuando abra Galene."}
        </p>
      );
    }
    return <p className="text-accent">You&apos;re on the list. We&apos;ll email you when Galene opens.</p>;
  }

  if (isV3) {
    return (
      <form onSubmit={submit} className="v3-wl-form">
        <label htmlFor="v3wl" className="sr-only">
          {isEn ? "Email" : "Correo"}
        </label>
        <input
          id="v3wl"
          type="email"
          required
          autoComplete="email"
          placeholder={isEn ? "you@email.com" : "tu@correo.com"}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="v3-wl-input"
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className="btn-night v3-wl-btn"
        >
          {state === "loading"
            ? isEn
              ? "Saving…"
              : "Guardando…"
            : isEn
              ? "Notify me"
              : "Avisarme"}
        </button>
        <div className="basis-full">
          <TurnstileWidget theme="dark" onToken={setTurnstileToken} resetSignal={resetSignal} />
        </div>
        {state === "error" && <p className="v3-wl-error">{message}</p>}
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
      <label htmlFor="waitlist-email" className="sr-only">Email</label>
      <input
        id="waitlist-email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@email.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="flex-1 rounded-full border border-line bg-card px-5 py-3 text-foreground placeholder:text-muted focus:border-accent-2 focus:outline-none"
      />
      <button
        type="submit"
        disabled={state === "loading"}
        className="rounded-full border border-accent-2 px-6 py-3 font-semibold text-foreground transition hover:bg-accent-2/15 disabled:opacity-60"
      >
        {state === "loading" ? "Saving…" : "Join the waitlist"}
      </button>
      <div className="sm:basis-full">
        <TurnstileWidget theme="dark" onToken={setTurnstileToken} resetSignal={resetSignal} />
      </div>
      {state === "error" && <p className="text-sm text-red-300 sm:basis-full">{message}</p>}
    </form>
  );
}
