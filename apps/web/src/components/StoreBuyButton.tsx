"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDistinctId, getOrSaveFirstTouch, track } from "@/lib/analytics";

interface PriceOption {
  id: string;
  amount: number;
  currency: string;
  interval: string | null;
}

function formatPrice(amount: number, currency: string): string {
  const cur = currency.toLowerCase();
  const major = amount / 100;
  if (cur === "cop") return `COP $${Math.round(major).toLocaleString("en-US")}`;
  return `$${major.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

export function StoreBuyButton({
  productId,
  variantId,
  productType,
  stock,
  trackInventory = true,
  allowBackorder = false,
  prices,
  stripeConfigured,
}: {
  productId: string;
  variantId: string;
  productType: string;
  stock: number | null;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  prices: PriceOption[];
  stripeConfigured: boolean;
}) {
  const router = useRouter();
  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    prices.find((p) => p.currency === "usd")?.currency ?? prices[0]?.currency ?? "usd"
  );
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePrice =
    prices.find((p) => p.currency === selectedCurrency) ?? prices[0] ?? null;

  const isOutOfStock =
    productType === "physical" &&
    trackInventory &&
    !allowBackorder &&
    stock !== null &&
    stock <= 0;
  const maxQty =
    productType === "physical"
      ? !trackInventory || allowBackorder
        ? 20
        : Math.min(20, stock !== null ? Math.max(1, stock) : 20)
      : 1;

  if (!stripeConfigured) {
    return (
      <Link
        href="/#waitlist"
        className="inline-flex items-center justify-center rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-[#1a1408] transition hover:brightness-110"
      >
        Únete a la lista de espera
      </Link>
    );
  }

  async function handleBuy() {
    if (isOutOfStock || !activePrice) return;
    track("checkout_start", {
      product_id: productId,
      variant_id: variantId,
      currency: activePrice.currency,
      quantity,
    });
    setLoading(true);
    setError(null);

    try {
      const { utm } = getOrSaveFirstTouch();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          variantId,
          currency: activePrice.currency,
          quantity,
          utm,
          distinct_id: getDistinctId(),
        }),
      });
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        loginRequired?: boolean;
      };
      if (res.status === 401 || data.loginRequired) {
        const next = encodeURIComponent(window.location.pathname);
        router.push(`/join?next=${next}`);
        return;
      }
      if (!res.ok || !data.url) {
        throw new Error(data.error ?? "No pudimos iniciar el pago. Intenta de nuevo.");
      }
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos iniciar el pago.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {prices.length > 1 && (
        <div className="flex items-center gap-2">
          {prices.map((pr) => (
            <button
              key={pr.id}
              type="button"
              onClick={() => setSelectedCurrency(pr.currency)}
              className={`rounded-full border px-3 py-1 text-xs font-medium uppercase transition ${
                selectedCurrency === pr.currency
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-line bg-card text-muted hover:text-foreground"
              }`}
            >
              {pr.currency}
            </button>
          ))}
        </div>
      )}

      {activePrice && (
        <p className="font-mono text-2xl font-semibold text-foreground">
          {formatPrice(activePrice.amount, activePrice.currency)}
          {activePrice.interval ? (
            <span className="ml-1 text-sm font-normal text-muted">
              / {activePrice.interval}
            </span>
          ) : null}
        </p>
      )}

      {productType === "physical" && !isOutOfStock && (
        <div className="flex items-center gap-3">
          <label className="text-xs text-muted" htmlFor="store-qty">
            Cantidad
          </label>
          <select
            id="store-qty"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="h-9 rounded-lg border border-line bg-card px-3 text-sm text-foreground"
          >
            {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="button"
        onClick={() => void handleBuy()}
        disabled={loading || isOutOfStock || !activePrice}
        className="w-full rounded-full bg-accent px-6 py-3.5 text-sm font-semibold text-[#1a1408] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {isOutOfStock ? "Agotado" : loading ? "Abriendo pago…" : "Comprar"}
      </button>

      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
