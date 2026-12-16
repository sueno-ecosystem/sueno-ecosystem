"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import type { Database } from "@galene/shared";
import { formatMinorCurrency } from "@/lib/format";

export type VariantRow = Database["public"]["Tables"]["store_product_variants"]["Row"];
type PriceRow = Database["public"]["Tables"]["store_product_prices"]["Row"];
type ImageRow = Database["public"]["Tables"]["store_product_images"]["Row"];

export interface OptionWithValues {
  id?: string;
  name: string;
  values: Array<{ value: string; swatch_hex: string | null }>;
}

export function VariantsTab({
  productId,
  initialOptions,
  initialVariants,
  prices,
  images,
  canEdit,
  isOwner,
  stripeConfigured,
}: {
  productId: string;
  initialOptions: OptionWithValues[];
  initialVariants: VariantRow[];
  prices: PriceRow[];
  images: ImageRow[];
  canEdit: boolean;
  isOwner: boolean;
  stripeConfigured: boolean;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<OptionWithValues[]>(initialOptions);
  const [variants, setVariants] = useState<VariantRow[]>(initialVariants);
  const [newValByOpt, setNewValByOpt] = useState<Record<number, string>>({});
  const [newHexByOpt, setNewHexByOpt] = useState<Record<number, string>>({});

  const [bulkStock, setBulkStock] = useState("");
  const [bulkUsd, setBulkUsd] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activePricesByVariant = new Map<string, PriceRow[]>();
  for (const pr of prices) {
    if (!pr.active || !pr.variant_id) continue;
    const arr = activePricesByVariant.get(pr.variant_id) ?? [];
    arr.push(pr);
    activePricesByVariant.set(pr.variant_id, arr);
  }

  function addOption() {
    if (options.length >= 3) return;
    setOptions([...options, { name: options.length === 0 ? "Color" : "Talla", values: [] }]);
  }

  function removeOption(idx: number) {
    setOptions(options.filter((_, i) => i !== idx));
  }

  function addOptionValue(optIdx: number) {
    const val = (newValByOpt[optIdx] ?? "").trim();
    if (!val) return;
    const hex = (newHexByOpt[optIdx] ?? "").trim();
    const validHex = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : null;
    setOptions((prev) =>
      prev.map((o, i) =>
        i === optIdx
          ? {
              ...o,
              values: o.values.some((v) => v.value.toLowerCase() === val.toLowerCase())
                ? o.values
                : [...o.values, { value: val, swatch_hex: validHex }],
            }
          : o
      )
    );
    setNewValByOpt((prev) => ({ ...prev, [optIdx]: "" }));
  }

  function removeOptionValue(optIdx: number, valIdx: number) {
    setOptions((prev) =>
      prev.map((o, i) =>
        i === optIdx ? { ...o, values: o.values.filter((_, j) => j !== valIdx) } : o
      )
    );
  }

  async function syncOptions() {
    if (!canEdit) return;
    const cleanOptions = options
      .map((o) => ({
        name: o.name.trim(),
        values: o.values.map((v) => ({
          value: v.value.trim(),
          swatch_hex: v.swatch_hex || null,
        })),
      }))
      .filter((o) => o.name && o.values.length > 0);

    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/store-products/${productId}/variants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ options: cleanOptions }),
      });
      const data = (await res.json()) as { variants?: VariantRow[]; error?: string };
      if (!res.ok || !data.variants) {
        throw new Error(data.error ?? "Failed to sync variants.");
      }
      setVariants(data.variants);
      setFeedback(
        stripeConfigured
          ? `Synced ${data.variants.length} variant(s) with Stripe.`
          : `${data.variants.length} variante(s) guardada(s) en borrador.`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync variants.");
    } finally {
      setBusy(false);
    }
  }

  async function saveVariantField(
    variantId: string,
    patch: Record<string, unknown>
  ) {
    if (!canEdit) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/store-products/${productId}/variants`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", variantId, ...patch }),
      });
      const data = (await res.json()) as { variant?: VariantRow; error?: string };
      if (!res.ok || !data.variant) throw new Error(data.error ?? "Failed to update variant.");
      setVariants((prev) => prev.map((v) => (v.id === variantId ? data.variant! : v)));
      setFeedback("Variant updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update variant.");
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkApply() {
    if (!canEdit || variants.length === 0) return;
    const activeIds = variants.filter((v) => v.active).map((v) => v.id);
    if (activeIds.length === 0) return;

    const payload: Record<string, unknown> = { action: "bulk", variantIds: activeIds };
    if (bulkStock.trim() !== "") {
      const n = Number.parseInt(bulkStock, 10);
      if (Number.isInteger(n) && n >= 0) payload.stock = n;
    }
    if (isOwner && bulkUsd.trim() !== "") {
      const cents = Math.round(Number.parseFloat(bulkUsd) * 100);
      if (Number.isInteger(cents) && cents > 0) {
        payload.price = { amount: cents, currency: "usd" };
      }
    }
    if (!("stock" in payload) && !("price" in payload)) return;

    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/store-products/${productId}/variants`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Bulk update failed.");
      setBulkStock("");
      setBulkUsd("");
      setFeedback("Bulk changes applied.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk update failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Opciones builder */}
      <div className="space-y-4 rounded-lg border border-border bg-bg-subtle p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-fg">Opciones (máx. 3)</h2>
            <p className="text-xs text-fg-muted">
              Ejemplo: Color (con swatch) y Talla. Cada combinación genera una variante con su
              propio producto y precio en Stripe.
            </p>
          </div>
          {canEdit && options.length < 3 && (
            <button
              type="button"
              onClick={addOption}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg hover:bg-bg-muted sm:min-h-0 sm:py-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar opción</span>
            </button>
          )}
        </div>

        {options.map((opt, idx) => (
          <div key={idx} className="space-y-3 rounded-md border border-border bg-bg p-3.5">
            <div className="flex items-center gap-2">
              <input
                value={opt.name}
                disabled={!canEdit}
                maxLength={60}
                onChange={(e) =>
                  setOptions((prev) =>
                    prev.map((o, i) => (i === idx ? { ...o, name: e.target.value } : o))
                  )
                }
                placeholder="Nombre de opción (ej. Color)"
                className="h-10 flex-1 rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg sm:h-8 sm:text-xs"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => removeOption(idx)}
                  aria-label="Eliminar opción"
                  className="flex h-10 w-10 items-center justify-center rounded-md border border-border text-fg-muted hover:text-red-500 sm:h-8 sm:w-8"
                >
                  <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {opt.values.map((v, vIdx) => (
                <span
                  key={`${v.value}-${vIdx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-subtle px-2.5 py-1 text-xs text-fg"
                >
                  {v.swatch_hex && (
                    <span
                      className="h-3 w-3 rounded-full border border-black/20"
                      style={{ backgroundColor: v.swatch_hex }}
                    />
                  )}
                  <span>{v.value}</span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeOptionValue(idx, vIdx)}
                      className="text-fg-muted hover:text-red-500"
                      aria-label={`Quitar ${v.value}`}
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={newValByOpt[idx] ?? ""}
                  onChange={(e) =>
                    setNewValByOpt((prev) => ({ ...prev, [idx]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addOptionValue(idx);
                    }
                  }}
                  placeholder="Nuevo valor (ej. Noche, M)"
                  className="h-10 min-w-[160px] flex-1 rounded-md border border-border bg-bg px-3 text-sm text-fg sm:h-8 sm:text-xs"
                />
                <input
                  type="color"
                  aria-label="Color swatch"
                  value={newHexByOpt[idx] || "#1F2340"}
                  onChange={(e) =>
                    setNewHexByOpt((prev) => ({ ...prev, [idx]: e.target.value }))
                  }
                  className="h-10 w-10 cursor-pointer rounded border border-border bg-bg p-0.5 sm:h-8 sm:w-8"
                />
                <button
                  type="button"
                  onClick={() => addOptionValue(idx)}
                  className="min-h-[40px] rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:bg-bg-muted sm:min-h-0 sm:py-1.5"
                >
                  Añadir
                </button>
              </div>
            )}
          </div>
        ))}

        {canEdit && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => void syncOptions()}
              className="min-h-[44px] rounded-md bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90 disabled:opacity-50 sm:min-h-0 sm:py-1.5 sm:text-xs"
            >
              {busy ? "Sincronizando…" : "Guardar opciones y generar variantes"}
            </button>
          </div>
        )}
      </div>

      {/* Bulk edit bar */}
      {canEdit && variants.length > 1 && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-bg-subtle p-4">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-fg-muted">
              Stock masivo (activas)
            </label>
            <input
              type="number"
              min={0}
              value={bulkStock}
              onChange={(e) => setBulkStock(e.target.value)}
              placeholder="Ej. 25"
              className="h-10 w-32 rounded-md border border-border bg-bg px-3 text-sm text-fg sm:h-8 sm:text-xs"
            />
          </div>
          {isOwner && (
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-fg-muted">
                Precio base USD (owner)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.50"
                value={bulkUsd}
                onChange={(e) => setBulkUsd(e.target.value)}
                placeholder="Ej. 39.00"
                className="h-10 w-36 rounded-md border border-border bg-bg px-3 text-sm text-fg sm:h-8 sm:text-xs"
              />
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBulkApply()}
            className="min-h-[40px] rounded-md border border-border bg-bg px-3.5 text-xs font-medium text-fg hover:bg-bg-muted sm:min-h-0 sm:py-1.5"
          >
            Aplicar a todas
          </button>
        </div>
      )}

      {/* Variants list: cards on mobile, table on desktop */}
      <div className="space-y-2.5 md:hidden">
        {variants.map((v) => {
          const vPrices = activePricesByVariant.get(v.id) ?? [];
          const isLow = v.track_inventory && v.stock >= 0 && v.stock <= v.low_stock_threshold;
          return (
            <div key={`m-${v.id}`} className="space-y-3 rounded-lg border border-border bg-bg p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-fg">{v.title}</p>
                {v.stock < 0 ? (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    {Math.abs(v.stock)} pendientes
                  </span>
                ) : isLow ? (
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    Bajo stock ({v.stock})
                  </span>
                ) : null}
              </div>
              <p className="font-mono text-xs text-fg-muted">
                {vPrices.length > 0
                  ? vPrices.map((p) => formatMinorCurrency(p.amount, p.currency)).join(" · ")
                  : "Sin precio activo"}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] uppercase text-fg-muted">SKU</label>
                  <input
                    defaultValue={v.sku ?? ""}
                    disabled={!canEdit}
                    onBlur={(e) => {
                      if (e.target.value !== (v.sku ?? "")) {
                        void saveVariantField(v.id, { sku: e.target.value.trim() || null });
                      }
                    }}
                    className="mt-1 h-10 w-full rounded border border-border bg-bg-subtle px-2.5 font-mono text-sm text-fg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase text-fg-muted">Stock</label>
                  <input
                    type="number"
                    defaultValue={v.stock}
                    disabled={!canEdit}
                    onBlur={(e) => {
                      const n = Number.parseInt(e.target.value, 10);
                      if (!Number.isNaN(n) && n !== v.stock) {
                        void saveVariantField(v.id, { stock: n });
                      }
                    }}
                    className="mt-1 h-10 w-full rounded border border-border bg-bg-subtle px-2.5 font-mono text-sm text-fg"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={v.allow_backorder}
                    disabled={!canEdit}
                    onChange={(e) =>
                      void saveVariantField(v.id, { allow_backorder: e.target.checked })
                    }
                    className="accent-accent"
                  />
                  <span>Backorder</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={v.active}
                    disabled={!canEdit}
                    onChange={(e) => void saveVariantField(v.id, { active: e.target.checked })}
                    className="accent-accent"
                  />
                  <span>Activa</span>
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Variante</th>
              <th className="px-3 py-2 font-medium">SKU</th>
              <th className="px-3 py-2 font-medium">Precio</th>
              <th className="px-3 py-2 font-medium">Stock</th>
              <th className="px-3 py-2 font-medium">Imagen</th>
              <th className="px-3 py-2 font-medium">Backorder</th>
              <th className="px-3 py-2 font-medium">Activa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {variants.map((v) => {
              const vPrices = activePricesByVariant.get(v.id) ?? [];
              const isLow = v.track_inventory && v.stock >= 0 && v.stock <= v.low_stock_threshold;
              return (
                <tr key={v.id}>
                  <td className="px-3 py-2.5 font-medium text-fg">
                    <div>{v.title}</div>
                    {v.stock < 0 ? (
                      <span className="mt-0.5 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                        {Math.abs(v.stock)} pendientes
                      </span>
                    ) : isLow ? (
                      <span className="mt-0.5 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-400">
                        Bajo stock
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      defaultValue={v.sku ?? ""}
                      disabled={!canEdit}
                      onBlur={(e) => {
                        if (e.target.value !== (v.sku ?? "")) {
                          void saveVariantField(v.id, { sku: e.target.value.trim() || null });
                        }
                      }}
                      className="h-8 w-28 rounded border border-border bg-bg-subtle px-2 font-mono text-xs text-fg"
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-fg">
                    {vPrices.length > 0
                      ? vPrices.map((p) => formatMinorCurrency(p.amount, p.currency)).join(" · ")
                      : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      defaultValue={v.stock}
                      disabled={!canEdit}
                      onBlur={(e) => {
                        const n = Number.parseInt(e.target.value, 10);
                        if (!Number.isNaN(n) && n !== v.stock) {
                          void saveVariantField(v.id, { stock: n });
                        }
                      }}
                      className="h-8 w-20 rounded border border-border bg-bg-subtle px-2 font-mono text-xs text-fg"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={v.image_id ?? ""}
                      disabled={!canEdit}
                      onChange={(e) =>
                        void saveVariantField(v.id, { image_id: e.target.value || null })
                      }
                      className="h-8 max-w-[140px] rounded border border-border bg-bg-subtle px-2 text-xs text-fg"
                    >
                      <option value="">Default</option>
                      {images.map((im, i) => (
                        <option key={im.id} value={im.id}>
                          #{i + 1} {im.alt || "Imagen"}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={v.allow_backorder}
                      disabled={!canEdit}
                      onChange={(e) =>
                        void saveVariantField(v.id, { allow_backorder: e.target.checked })
                      }
                      className="accent-accent"
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={v.active}
                      disabled={!canEdit}
                      onChange={(e) => void saveVariantField(v.id, { active: e.target.checked })}
                      className="accent-accent"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
