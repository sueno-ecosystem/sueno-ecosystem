"use client";

import { useState } from "react";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { getDistinctId, getOrSaveFirstTouch, track } from "@/lib/analytics";

export function CheckoutButton({
  children,
  location = "hero",
  className = "",
  variant = "legacy",
  loadingText = "Opening checkout…",
  errorFallback = "Something went wrong. Try again.",
  trackingProps,
  wrapperClassName = "",
}: {
  children: React.ReactNode;
  location?: "hero" | "founding" | "header";
  className?: string;
  variant?: "legacy" | "day" | "night";
  loadingText?: string;
  errorFallback?: string;
  trackingProps?: Record<string, string>;
  wrapperClassName?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  async function start() {
    track("cta_click", { location, ...trackingProps });
    track("checkout_start", { location, ...trackingProps });
    setLoading(true);
    setError(null);
    try {
      const { utm } = getOrSaveFirstTouch();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          utm,
          distinct_id: getDistinctId(),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? errorFallback);
      window.location.href = data.url;
    } catch (e) {
      const message = e instanceof Error ? e.message : errorFallback;
      track("checkout_error", { message });
      setResetSignal((n) => n + 1);
      setError(message);
      setLoading(false);
    }
  }

  const buttonClass =
    variant === "day"
      ? `btn-day ${className}`.trim()
      : variant === "night"
        ? `btn-night ${className}`.trim()
        : `rounded-full bg-accent px-6 py-3.5 text-base font-semibold text-[#1a1408] transition hover:brightness-110 disabled:opacity-60 ${className}`.trim();

  const errorClass =
    variant === "day"
      ? "v3-checkout-error-day"
      : variant === "night"
        ? "v3-checkout-error-night"
        : "text-sm text-red-300";

  const wrapperClass =
    variant === "legacy"
      ? `flex flex-col items-center gap-2 sm:items-start ${wrapperClassName}`.trim()
      : `v3-checkout-wrap ${wrapperClassName}`.trim();

  return (
    <div className={wrapperClass}>
      <button type="button" onClick={start} disabled={loading} className={buttonClass}>
        {loading ? loadingText : children}
      </button>
      <TurnstileWidget
        theme={variant === "day" ? "light" : "dark"}
        onToken={setTurnstileToken}
        resetSignal={resetSignal}
      />
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
}
