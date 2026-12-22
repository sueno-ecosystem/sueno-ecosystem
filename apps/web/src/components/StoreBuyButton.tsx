"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDistinctId, getOrSaveFirstTouch, track } from "@/lib/analytics";
import { addToCart } from "@/lib/cart";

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
  productName,
  productSlug,
  variantId,
  variantTitle = null,
  imageUrl = null,
  productType,
  stock,
  trackInventory = true,
  allowBackorder = false,
  prices,
  stripeConfigured,
}: {
  productId: string;
  productName?: string;
  productSlug?: string;
  variantId: string;
  variantTitle?: string | null;
  imageUrl?: string | null;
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

  function handleAddToBag() {
    if (isOutOfStock || !activePrice || !productSlug || !productName) return;
    addToCart({
      productId,
      variantId,
      slug: productSlug,
      name: productName,
      variantTitle,
      kicker: "GALENE ATELIER",
      imageUrl,
      amount: activePrice.amount,
      currency: activePrice.currency.toLowerCase() === "cop" ? "cop" : "usd",
      quantity,
    });
    router.push("/carrito");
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
                  ? "border-[#1F2340] bg-[#1F2340] text-[#F6F1E9]"
                  : "border-[#E6E0D6] bg-[#FBF8F3] text-[#5A6B7E] hover:text-[#1F2340]"
              }`}
            >
              {pr.currency}
            </button>
          ))}
        </div>
      )}

      {/* Price & Quantity Stepper on the Same Row */}
      <div className="flex items-center justify-between gap-3">
        {activePrice ? (
          <p className="ma-serif m-0 text-[32px] leading-none text-[#1F2340]">
            {formatPrice(activePrice.amount, activePrice.currency)}
            {activePrice.interval ? (
              <span className="ml-1 font-sans text-sm font-normal text-[#5A6B7E]">
                / {activePrice.interval}
              </span>
            ) : null}
          </p>
        ) : (
          <span />
        )}

        {productType === "physical" && !isOutOfStock && (
          <div className="flex shrink-0 items-center gap-3 rounded-full border border-[#E6E0D6] bg-[#FBF8F3] px-3.5 py-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Disminuir cantidad"
              className="w-5 text-center text-[16px] text-[#1F2340]"
            >
              −
            </button>
            <span className="w-5 text-center text-[13.5px] font-medium text-[#1F2340]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              aria-label="Aumentar cantidad"
              className="w-5 text-center text-[16px] text-[#1F2340]"
            >
              +
            </button>
          </div>
        )}
      </div>

      {/* Full-Width Comprar ahora + Agregar al carrito */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => void handleBuy()}
          disabled={loading || isOutOfStock || !activePrice}
          className="w-full rounded-full bg-[#1F2340] px-6 py-3.5 text-sm font-medium text-[#F6F1E9] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isOutOfStock
            ? "Agotado"
            : loading
              ? "Abriendo pago…"
              : "Comprar ahora"}
        </button>

        {productType === "physical" && !isOutOfStock && productSlug && productName ? (
          <button
            type="button"
            onClick={handleAddToBag}
            className="w-full rounded-full border border-[#D8C5A0] bg-[#FBF8F3] px-6 py-3 text-sm font-medium text-[#1F2340] transition hover:border-[#B8893E]"
          >
            Agregar al carrito
          </button>
        ) : null}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
