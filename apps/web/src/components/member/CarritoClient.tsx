"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getDistinctId, getOrSaveFirstTouch } from "@/lib/analytics";
import {
  CART_EVENT,
  formatCartPrice,
  loadCart,
  removeFromCart,
  updateCartItemQty,
  type CartItem,
} from "@/lib/cart";
import { localizePath, type Locale } from "@/lib/i18n";

export function CarritoClient({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  const router = useRouter();
  const [items, setItems] = useState<CartItem[]>([]);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setItems(loadCart());
    sync();
    window.addEventListener(CART_EVENT, sync);
    return () => window.removeEventListener(CART_EVENT, sync);
  }, []);

  const primaryCurrency = items[0]?.currency ?? "cop";
  const subtotalCents = items.reduce(
    (sum, it) => sum + it.amount * it.quantity,
    0
  );
  const subtotalText =
    primaryCurrency === "cop"
      ? `$${Math.round(subtotalCents / 100).toLocaleString("es-CO")} COP`
      : `$${(subtotalCents / 100).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })} USD`;

  async function handleCheckout() {
    const first = items[0];
    if (!first || paying) return;
    setPaying(true);
    setError(null);
    try {
      const { utm } = getOrSaveFirstTouch();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: first.productId,
          variantId: first.variantId,
          currency: first.currency,
          quantity: first.quantity,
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
        router.push(localizePath("/join?next=/carrito", locale));
        return;
      }
      if (!res.ok || !data.url) {
        throw new Error(
          data.error ??
            (isEn
              ? "Could not start checkout."
              : "No pudimos iniciar el pago. Intenta de nuevo.")
        );
      }
      window.location.href = data.url;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Could not start checkout."
            : "No pudimos iniciar el pago."
      );
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-[680px] flex-col">
      {/* Top Header + Secondary Ring */}
      <div className="shrink-0 px-5 pt-8">
        <div className="flex items-center justify-between">
          <Link
            href={localizePath("/tienda", locale)}
            aria-label={isEn ? "Back to store" : "Volver a la tienda"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] no-underline transition hover:border-[#B8893E]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <span className="ma-cap text-[#8A6528]">
            {isEn ? "Your bag" : "Tu bolsa"}
          </span>
          <span className="w-10" aria-hidden="true" />
        </div>

        <h1 className="ma-serif mt-3 text-center text-[clamp(40px,5vw,56px)] leading-[1.0] text-[#1F2340]">
          {isEn ? "Cart" : "Carrito"}
        </h1>
      </div>

      <div className="relative my-5 w-full shrink-0 overflow-hidden" aria-hidden="true">
        <Image
          src="/brand/galene-ring-top.webp"
          alt=""
          width={3840}
          height={640}
          unoptimized
          decoding="async"
          className="mx-auto block h-[48px] w-[108%] max-w-none object-cover sm:h-[62px]"
          style={{
            filter:
              "drop-shadow(0 -6px 14px rgba(233,205,146,0.45)) drop-shadow(0 12px 22px rgba(31,35,64,0.22))",
          }}
        />
      </div>

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full rounded-[24px] border border-[#E6E0D6] bg-[#FBF8F3] p-8 text-center">
            <p className="ma-serif text-[26px] text-[#1F2340]">
              {isEn ? "Your bag is empty" : "Tu bolsa está vacía"}
            </p>
            <Link
              href={localizePath("/tienda", locale)}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-[#1F2340] px-6 py-3 text-sm font-medium text-[#F6F1E9] no-underline transition hover:opacity-90"
            >
              {isEn ? "Explore store" : "Ir a la tienda"}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Middle: Vertically Centered when few, Scrollable when many */}
          <div className="flex flex-1 flex-col px-5 py-3">
            <div className="my-auto w-full space-y-3">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center gap-3.5 rounded-[22px] border border-[#E6E0D6] bg-[#FBF8F3] p-3.5"
                >
                  <Link
                    href={localizePath(`/tienda/${item.slug}`, locale)}
                    aria-label={item.name}
                    className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#1F2340]"
                  >
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : null}
                  </Link>

                  <Link
                    href={localizePath(`/tienda/${item.slug}`, locale)}
                    className="min-w-0 flex-1 no-underline"
                  >
                    <p className="ma-cap m-0 text-[10px] text-[#8A6528]">
                      {item.kicker}
                    </p>
                    <p className="ma-serif m-0 truncate text-[20px] leading-tight text-[#1F2340]">
                      {item.name}
                    </p>
                    <p className="m-0 mt-0.5 text-[12px] text-[#5A6B7E]">
                      {item.variantTitle ? `${item.variantTitle} · ` : ""}
                      {formatCartPrice(item.amount, item.currency)}
                    </p>
                  </Link>

                  <div className="flex shrink-0 items-center gap-2">
                    <div className="flex items-center gap-2.5 rounded-full border border-[#E6E0D6] bg-[#F6F1E9] px-2.5 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          setItems(updateCartItemQty(item.variantId, -1))
                        }
                        aria-label="Restar"
                        className="w-4 text-center text-[15px] text-[#1F2340]"
                      >
                        −
                      </button>
                      <span className="w-4 text-center text-[13px] font-medium text-[#1F2340]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setItems(updateCartItemQty(item.variantId, 1))
                        }
                        aria-label="Sumar"
                        className="w-4 text-center text-[15px] text-[#1F2340]"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setItems(removeFromCart(item.variantId))}
                      aria-label={isEn ? "Remove" : "Eliminar"}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#9A3E3E] transition hover:bg-[#9A3E3E]/10"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom: Pinned Total + Pagar con Stripe */}
          <div className="sticky bottom-0 shrink-0 space-y-3 border-t border-[#E6E0D6] bg-[#F6F1E9]/95 px-5 pb-6 pt-4 backdrop-blur-sm">
            <div className="space-y-2 rounded-[20px] border border-[#E6E0D6] bg-[#FBF8F3] px-4 py-3.5">
              <div className="flex items-center justify-between text-[12px] text-[#5A6B7E]">
                <span>{isEn ? "Shipping from Bogotá" : "Envío desde Bogotá"}</span>
                <span>{isEn ? "Calculated at Stripe" : "En Stripe"}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#EAE4DA] pt-2">
                <span className="text-[13px] font-medium text-[#1F2340]">
                  Total
                </span>
                <span className="ma-serif text-[28px] leading-none text-[#1F2340]">
                  {subtotalText}
                </span>
              </div>
            </div>

            {error ? (
              <p className="text-center text-xs text-red-700">{error}</p>
            ) : null}

            <button
              type="button"
              onClick={() => void handleCheckout()}
              disabled={paying}
              className="w-full rounded-full bg-[#1F2340] py-3.5 text-sm font-medium text-[#F6F1E9] transition hover:opacity-90 disabled:opacity-50"
            >
              {paying
                ? isEn
                  ? "Opening Stripe…"
                  : "Abriendo Stripe…"
                : isEn
                  ? "Continue to Stripe checkout"
                  : "Pagar con Stripe"}
            </button>
            <p className="text-center text-[11px] text-[#5A6B7E]">
              {isEn
                ? "Encrypted checkout · Card, PSE & Apple Pay"
                : "Pago cifrado · Tarjeta, PSE y Apple Pay"}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
