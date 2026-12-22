"use client";

import { useMemo, useState } from "react";
import type {
  GaleneOptionWithValues,
  GaleneVariantWithDetails,
  StoreProduct,
} from "@/lib/store";
import { StoreBuyButton } from "@/components/StoreBuyButton";
import {
  ProductGallery,
  type GallerySlide,
} from "@/components/shared/ProductGallery";
import { FilterDropdown } from "@/components/shared/FilterDropdown";

function isVariantSoldOut(
  productType: string,
  v: GaleneVariantWithDetails
): boolean {
  return (
    productType === "physical" &&
    v.track_inventory &&
    !v.allow_backorder &&
    v.stock <= 0
  );
}

function buildInitialSelection(
  options: GaleneOptionWithValues[],
  variants: GaleneVariantWithDetails[],
  productType: string
): Record<string, string> {
  const firstAvailable =
    variants.find((v) => !isVariantSoldOut(productType, v)) ?? variants[0];
  if (!firstAvailable) return {};
  const map: Record<string, string> = {};
  for (const opt of options) {
    const match = opt.values.find((val) =>
      firstAvailable.optionValueIds.includes(val.id)
    );
    if (match) map[opt.id] = match.id;
    else if (opt.values[0]) map[opt.id] = opt.values[0].id;
  }
  return map;
}

export function StoreProductDetailClient({
  product,
  slides,
  options,
  variants,
  stripeConfigured,
  userEmail,
}: {
  product: StoreProduct;
  slides: GallerySlide[];
  options: GaleneOptionWithValues[];
  variants: GaleneVariantWithDetails[];
  stripeConfigured: boolean;
  userEmail: string | null;
}) {
  const [selectedValues, setSelectedValues] = useState<Record<string, string>>(() =>
    buildInitialSelection(options, variants, product.type)
  );

  // Restock notification form state
  const [notifyEmail, setNotifyEmail] = useState(userEmail ?? "");
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifySentFor, setNotifySentFor] = useState<string | null>(null);
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const selectedVariant = useMemo(() => {
    if (variants.length === 0) return null;
    if (options.length === 0) return variants[0];
    const targetIds = Object.values(selectedValues);
    const exact = variants.find(
      (v) =>
        v.optionValueIds.length === targetIds.length &&
        targetIds.every((id) => v.optionValueIds.includes(id))
    );
    return exact ?? variants[0];
  }, [options.length, selectedValues, variants]);

  const galleryIndex = selectedVariant?.image_id
    ? (() => {
        const idx = slides.findIndex((s) => s.id === selectedVariant.image_id);
        return idx >= 0 ? idx : undefined;
      })()
    : undefined;

  function findVariantForCombination(
    nextSelection: Record<string, string>
  ): GaleneVariantWithDetails | undefined {
    const ids = Object.values(nextSelection);
    return variants.find(
      (v) =>
        v.optionValueIds.length === ids.length &&
        ids.every((id) => v.optionValueIds.includes(id))
    );
  }

  function selectOptionValue(optionId: string, valueId: string) {
    const candidate = { ...selectedValues, [optionId]: valueId };
    const exact = findVariantForCombination(candidate);
    if (exact) {
      setSelectedValues(candidate);
      return;
    }
    // Fall back to the first active variant that includes this value
    const fallback = variants.find((v) => v.optionValueIds.includes(valueId));
    if (fallback) {
      const next: Record<string, string> = {};
      for (const opt of options) {
        const val = opt.values.find((ov) => fallback.optionValueIds.includes(ov.id));
        if (val) next[opt.id] = val.id;
      }
      setSelectedValues(next);
    } else {
      setSelectedValues(candidate);
    }
  }

  async function handleRestockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVariant || !notifyEmail.trim()) return;
    setNotifyBusy(true);
    setNotifyError(null);
    try {
      const res = await fetch("/api/store/restock-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantId: selectedVariant.id,
          email: notifyEmail.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "No pudimos guardar tu aviso.");
      }
      setNotifySentFor(selectedVariant.id);
    } catch (err) {
      setNotifyError(
        err instanceof Error ? err.message : "No pudimos guardar tu aviso."
      );
    } finally {
      setNotifyBusy(false);
    }
  }

  const soldOut = selectedVariant
    ? isVariantSoldOut(product.type, selectedVariant)
    : false;
  const isLowStock =
    selectedVariant !== null &&
    product.type === "physical" &&
    selectedVariant.track_inventory &&
    !selectedVariant.allow_backorder &&
    selectedVariant.stock > 0 &&
    selectedVariant.stock <= selectedVariant.low_stock_threshold;
  const isBackorder =
    selectedVariant !== null &&
    product.type === "physical" &&
    selectedVariant.track_inventory &&
    selectedVariant.allow_backorder &&
    selectedVariant.stock <= 0;

  return (
    <div className="mt-7 grid gap-12 md:grid-cols-[1.1fr_1fr]">
      <ProductGallery
        key={`gal-${galleryIndex ?? "default"}`}
        slides={slides}
        initialIndex={galleryIndex ?? 0}
      />

      <div>
        {product.description && (
          <p className="whitespace-pre-line text-[15.5px] leading-relaxed text-[#5A6B7E]">
            {product.description}
          </p>
        )}

        {/* Option selectors */}
        {options.length > 0 && (
          <div className="mt-6 space-y-5">
            {options.map((opt) => {
              const hasSwatches = opt.values.some((v) => Boolean(v.swatch_hex));
              const activeValId = selectedValues[opt.id] ?? opt.values[0]?.id ?? "";
              const activeVal = opt.values.find((v) => v.id === activeValId);

              return (
                <div key={opt.id}>
                  <div className="mb-2 flex items-baseline gap-2 text-sm">
                    <span className="font-medium text-[#1F2340]">{opt.name}</span>
                    {activeVal && (
                      <span className="text-[#5A6B7E]">{activeVal.value}</span>
                    )}
                  </div>

                  {hasSwatches ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {opt.values.map((val) => {
                        const isSelected = val.id === activeValId;
                        const matching = findVariantForCombination({
                          ...selectedValues,
                          [opt.id]: val.id,
                        });
                        const valSoldOut =
                          !matching || isVariantSoldOut(product.type, matching);

                        return (
                          <button
                            key={val.id}
                            type="button"
                            onClick={() => selectOptionValue(opt.id, val.id)}
                            aria-label={`${opt.name}: ${val.value}${valSoldOut ? " (Agotado)" : ""}`}
                            aria-pressed={isSelected}
                            title={`${val.value}${valSoldOut ? " · Agotado" : ""}`}
                            className={`relative h-9 w-9 rounded-full border transition ${
                              isSelected
                                ? "border-[#C59B43] ring-2 ring-[#C59B43] ring-offset-2 ring-offset-[#FBF8F3]"
                                : "border-black/15 hover:border-[#C59B43]"
                            } ${valSoldOut ? "opacity-45" : ""}`}
                            style={{
                              backgroundColor: val.swatch_hex ?? "#D4C9B8",
                            }}
                          >
                            {valSoldOut && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center justify-center"
                              >
                                <span className="h-[1.5px] w-full -rotate-45 bg-[#1F2340]/70" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : opt.values.length <= 6 ? (
                    <div className="flex flex-wrap gap-2">
                      {opt.values.map((val) => {
                        const isSelected = val.id === activeValId;
                        const matching = findVariantForCombination({
                          ...selectedValues,
                          [opt.id]: val.id,
                        });
                        const valSoldOut =
                          !matching || isVariantSoldOut(product.type, matching);

                        return (
                          <button
                            key={val.id}
                            type="button"
                            onClick={() => selectOptionValue(opt.id, val.id)}
                            aria-pressed={isSelected}
                            className={`min-h-[40px] rounded-full border px-4 py-1.5 text-sm transition ${
                              isSelected
                                ? "border-[#C59B43] bg-[#C59B43]/15 font-medium text-[#1F2340]"
                                : "border-[#E6E0D6] bg-white text-[#5A6B7E] hover:border-[#C59B43] hover:text-[#1F2340]"
                            } ${valSoldOut ? "line-through opacity-55" : ""}`}
                          >
                            {val.value}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <FilterDropdown
                      title={opt.name}
                      value={activeValId}
                      options={opt.values.map((val) => {
                        const matching = findVariantForCombination({
                          ...selectedValues,
                          [opt.id]: val.id,
                        });
                        const valSoldOut =
                          !matching || isVariantSoldOut(product.type, matching);
                        return {
                          value: val.id,
                          label: valSoldOut ? `${val.value} (Agotado)` : val.value,
                        };
                      })}
                      onChange={(valId) => selectOptionValue(opt.id, valId)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Buy button OR Sold-out restock notify */}
        <div className="mt-6">
          {selectedVariant && !soldOut ? (
            <>
              <StoreBuyButton
                key={selectedVariant.id}
                productId={product.id}
                productName={product.name}
                productSlug={product.slug}
                variantId={selectedVariant.id}
                variantTitle={
                  selectedVariant.title &&
                  selectedVariant.title.trim().toLowerCase() !== "default"
                    ? selectedVariant.title.trim()
                    : null
                }
                imageUrl={slides[0]?.url ?? null}
                productType={product.type}
                stock={selectedVariant.stock}
                trackInventory={selectedVariant.track_inventory}
                allowBackorder={selectedVariant.allow_backorder}
                prices={selectedVariant.prices}
                stripeConfigured={stripeConfigured}
              />
              <p className="ma-meta mt-3">
                Pago seguro con Stripe · Apple Pay y Google Pay · envío a EE. UU. y Colombia
              </p>
              {isLowStock && (
                <p className="ma-meta mt-1.5 text-[#8a6a2f]">
                  Quedan {selectedVariant.stock}{" "}
                  {selectedVariant.stock === 1 ? "unidad" : "unidades"} · si se agota, te avisamos
                </p>
              )}
              {isBackorder && (
                <p className="ma-meta mt-1.5 text-[#8a6a2f]">
                  Disponible sobre pedido · te avisamos al despachar
                </p>
              )}
            </>
          ) : selectedVariant ? (
            <div className="rounded-2xl border border-[#E6E0D6] bg-white/70 p-4">
              <p className="text-sm font-medium text-[#1F2340]">
                Esta opción está agotada por ahora.
              </p>
              <p className="mt-1 text-xs text-[#5A6B7E]">
                Déjanos tu correo y te avisamos en cuanto vuelva a estar disponible.
              </p>

              {notifySentFor === selectedVariant.id ? (
                <p className="mt-3 text-sm font-medium text-[#8a6a2f]">
                  Listo. Te escribiremos cuando vuelva a haber stock.
                </p>
              ) : (
                <form
                  onSubmit={(e) => void handleRestockSubmit(e)}
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="email"
                    required
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    aria-label="Correo para aviso de reposición"
                    className="min-h-[44px] flex-1 rounded-full border border-[#E6E0D6] bg-white px-4 text-base text-[#1F2340] placeholder:text-[#8E96A4] focus:border-[#C59B43] focus:outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={notifyBusy}
                    className="min-h-[44px] shrink-0 rounded-full bg-[#1F2340] px-5 text-sm font-medium text-[#FBF8F3] transition hover:bg-[#2C3158] disabled:opacity-50"
                  >
                    {notifyBusy ? "Guardando…" : "Avísame cuando vuelva"}
                  </button>
                </form>
              )}
              {notifyError && (
                <p className="mt-2 text-xs text-red-700">{notifyError}</p>
              )}
            </div>
          ) : null}
        </div>

        <div className="mt-8 border-t border-[#E6E0D6]">
          {Array.isArray(product.characteristics) && product.characteristics.length > 0 && (
            <details open className="border-b border-[#E6E0D6] py-4">
              <summary className="cursor-pointer font-medium text-[#1F2340]">
                Características
              </summary>
              <dl className="mt-3 space-y-2 text-sm">
                {(product.characteristics as Array<{ label?: string; value?: string }>)
                  .filter((c) => c && typeof c.label === "string" && typeof c.value === "string")
                  .map((c, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6E0D6]/60 pb-1.5 last:border-b-0 last:pb-0"
                    >
                      <dt className="font-medium text-[#1F2340]">{c.label}</dt>
                      <dd className="text-[#5A6B7E]">{c.value}</dd>
                    </div>
                  ))}
              </dl>
            </details>
          )}

          {product.measurements && (
            <details open className="border-b border-[#E6E0D6] py-4">
              <summary className="cursor-pointer font-medium text-[#1F2340]">
                Medidas y dimensiones
              </summary>
              <p className="ma-meta mt-2.5 whitespace-pre-line">{product.measurements}</p>
            </details>
          )}

          <details open className="border-b border-[#E6E0D6] py-4">
            <summary className="cursor-pointer font-medium text-[#1F2340]">
              Envío y devoluciones
            </summary>
            <p className="ma-meta mt-2.5 whitespace-pre-line">
              {product.shipping_returns_policy?.trim() ||
                "Envíos a Colombia y Estados Unidos. Si necesitas cambio o devolución, escríbenos dentro de los 15 días posteriores a la entrega."}
            </p>
          </details>

          <details className="border-b border-[#E6E0D6] py-4">
            <summary className="cursor-pointer font-medium text-[#1F2340]">
              Cuidado
            </summary>
            <p className="ma-meta mt-2.5 whitespace-pre-line">
              {product.care_instructions?.trim() ||
                "Consulta las indicaciones incluidas en el empaque de tu pieza."}
            </p>
          </details>

          <details className="border-b border-[#E6E0D6] py-4">
            <summary className="cursor-pointer font-medium text-[#1F2340]">
              Por qué lo hicimos
            </summary>
            <p className="ma-meta mt-2.5 whitespace-pre-line">
              {product.why_we_made_it?.trim() ||
                "Diseñado para acompañar tus noches con calma, sin promesas exageradas."}
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
