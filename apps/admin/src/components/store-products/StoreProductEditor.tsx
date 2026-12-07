"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Eye,
  Trash2,
} from "lucide-react";
import type { AdminRole } from "@/lib/auth";
import { formatDateTime, formatMinorCurrency, publicMediaUrl } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { AdminPreviewModal } from "@/components/AdminPreviewModal";
import type {
  StoreImageRow,
  StorePriceRow,
  StoreProductRow,
} from "@/components/store-products/StoreProductsTable";
import {
  VariantsTab,
  type OptionWithValues,
  type VariantRow,
} from "@/components/store-products/VariantsTab";

type Tab = "details" | "variants" | "pricing" | "images" | "audit";

export function StoreProductEditor({
  initialProduct,
  initialPrices,
  initialImages,
  initialOptions,
  initialVariants,
  role,
  webBaseUrl,
  stripeConfigured,
}: {
  initialProduct: StoreProductRow;
  initialPrices: StorePriceRow[];
  initialImages: StoreImageRow[];
  initialOptions: OptionWithValues[];
  initialVariants: VariantRow[];
  role: AdminRole;
  webBaseUrl: string;
  stripeConfigured: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [tab, setTab] = useState<Tab>("details");
  const [product, setProduct] = useState<StoreProductRow>(initialProduct);
  const [prices, setPrices] = useState<StorePriceRow[]>(initialPrices);
  const [images, setImages] = useState<StoreImageRow[]>(initialImages);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Details form state
  const [name, setName] = useState(initialProduct.name);
  const [slug, setSlug] = useState(initialProduct.slug);
  const [description, setDescription] = useState(initialProduct.description ?? "");
  const [status, setStatus] = useState<"draft" | "active" | "archived">(
    initialProduct.status as "draft" | "active" | "archived"
  );
  const [seoTitle, setSeoTitle] = useState(initialProduct.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initialProduct.seo_description ?? "");
  const [accessMonths, setAccessMonths] = useState(
    initialProduct.access_months !== null ? String(initialProduct.access_months) : ""
  );
  const [requiresShipping, setRequiresShipping] = useState(initialProduct.requires_shipping);
  const [stock, setStock] = useState(
    initialProduct.stock !== null ? String(initialProduct.stock) : ""
  );
  const [weightGrams, setWeightGrams] = useState(
    initialProduct.weight_grams !== null ? String(initialProduct.weight_grams) : ""
  );
  const [savingDetails, setSavingDetails] = useState(false);

  // Pricing form state (owner-only)
  const [priceCurrency, setPriceCurrency] = useState<"usd" | "cop">("usd");
  const [priceAmountMajor, setPriceAmountMajor] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);

  // Images state
  const [busyImage, setBusyImage] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const previewHref = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${product.slug}`;
  const activePrices = prices.filter((p) => p.active);
  const archivedPrices = prices.filter((p) => !p.active);

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSavingDetails(true);
    setToast(null);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/store-products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          status,
          seo_title: seoTitle.trim() || null,
          seo_description: seoDescription.trim() || null,
          ...(product.type === "access"
            ? { access_months: accessMonths.trim() === "" ? null : parseInt(accessMonths, 10) }
            : {}),
          ...(product.type === "physical"
            ? {
                requires_shipping: requiresShipping,
                stock: stock.trim() === "" ? null : parseInt(stock, 10),
                weight_grams: weightGrams.trim() === "" ? null : parseInt(weightGrams, 10),
              }
            : {}),
        }),
      });
      const data = (await res.json()) as { product?: StoreProductRow; error?: string };
      if (!res.ok || !data.product) throw new Error(data.error ?? "Failed to save product.");

      setProduct(data.product);
      setToast("Saved & synced to Stripe.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function submitNewPrice(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner) return;
    setSavingPrice(true);
    setToast(null);
    setErrorMsg(null);

    try {
      const parsed = Number(priceAmountMajor.replace(/,/g, ""));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("Enter a valid positive amount.");
      }
      const amount = Math.round(parsed * 100);

      const res = await fetch(`/api/store-products/${product.id}/price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          currency: priceCurrency,
          interval: null,
        }),
      });
      const data = (await res.json()) as {
        price?: StorePriceRow;
        archivedPriceId?: string | null;
        error?: string;
      };
      if (!res.ok || !data.price) throw new Error(data.error ?? "Failed to change price.");

      setPrices((prev) => [
        data.price!,
        ...prev.map((p) =>
          p.id === data.archivedPriceId ? { ...p, active: false } : p
        ),
      ]);
      setPriceAmountMajor("");
      setToast("New Stripe Price created & activated; previous price archived.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update price.");
    } finally {
      setSavingPrice(false);
    }
  }

  async function handleImageUploaded(r2Key: string) {
    setBusyImage(true);
    setToast(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/store-products/${product.id}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ r2_key: r2Key, alt: product.name }),
      });
      const data = (await res.json()) as { image?: StoreImageRow; error?: string };
      if (!res.ok || !data.image) throw new Error(data.error ?? "Failed to save image.");
      setImages((prev) => [...prev, data.image!]);
      setToast("Image uploaded & synced to Stripe.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add image.");
    } finally {
      setBusyImage(false);
    }
  }

  async function moveImage(index: number, direction: -1 | 1) {
    if (!canEdit) return;
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setImages(next);

    const res = await fetch(`/api/store-products/${product.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", imageIds: next.map((i) => i.id) }),
    });
    if (!res.ok) {
      setImages(images);
      setErrorMsg("Failed to reorder images.");
    }
  }

  async function saveImageAlt(imageId: string, alt: string) {
    if (!canEdit) return;
    const res = await fetch(`/api/store-products/${product.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "alt", imageId, alt }),
    });
    if (res.ok) {
      setImages((prev) => prev.map((img) => (img.id === imageId ? { ...img, alt } : img)));
      setToast("Image alt text saved.");
    } else {
      setErrorMsg("Failed to update alt text.");
    }
  }

  async function deleteImage(imageId: string) {
    if (!canEdit) return;
    setBusyImage(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/store-products/${product.id}/images`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId }),
      });
      if (!res.ok) throw new Error("Failed to remove image.");
      setImages((prev) => prev.filter((i) => i.id !== imageId));
      setToast("Image removed & synced to Stripe.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove image.");
    } finally {
      setBusyImage(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/products"
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a productos</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight">{product.name}</h1>
            <StatusBadge status={product.status} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 py-1.5 text-xs font-medium text-fg hover:bg-bg-subtle"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Vista previa</span>
          </button>
          {product.status === "active" && (
            <a
              href={previewHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium text-fg-muted hover:text-fg"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Ver en la tienda</span>
            </a>
          )}
        </div>
      </div>

      {!stripeConfigured && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-400">
          La tienda aún no está conectada para cobros en este entorno.
        </div>
      )}

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="admin-tabs-scroll gap-1 border-b border-border">
        {(
          [
            ["details", "Detalles"],
            ["variants", `Opciones y variantes (${initialVariants.length})`],
            ["pricing", `Precios (${activePrices.length})`],
            ["images", `Fotos (${images.length})`],
            ["audit", "Historial"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors sm:px-3 sm:py-2 sm:text-xs ${
              tab === id
                ? "border-accent text-fg"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "details" && (
        <form
          onSubmit={saveDetails}
          className="space-y-5 rounded-lg border border-border bg-bg-subtle p-6"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Nombre del producto</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canEdit}
              required
              maxLength={200}
              className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg disabled:opacity-60 md:h-10 md:text-sm"
            />
            <p className="text-[11px] text-fg-muted">
              Es el nombre que verán las personas en la tienda y en su recibo.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Descripción</label>
            <textarea
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canEdit}
              className="w-full rounded-md border border-border bg-bg px-3 py-2 text-base text-fg disabled:opacity-60 md:text-sm"
            />
            <p className="text-[11px] text-fg-muted">
              Explica materiales, cómo se usa y qué incluye.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-fg">Estado</label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as "draft" | "active" | "archived")
                }
                disabled={!canEdit}
                className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg disabled:opacity-60 md:h-10 md:text-sm"
              >
                <option value="draft">Borrador (oculto)</option>
                <option value="active">Activo (visible en la tienda)</option>
                <option value="archived">Archivado</option>
              </select>
            </div>

            {product.type === "physical" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">
                  Unidades disponibles
                </label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  disabled={!canEdit}
                  placeholder="Sin límite"
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg disabled:opacity-60 md:h-10 md:text-sm"
                />
                <p className="text-[11px] text-fg-muted">
                  Si el producto tiene tallas o colores, gestiona el stock en Opciones y variantes.
                </p>
              </div>
            )}
          </div>

          <AdvancedSection
            title="Opciones avanzadas"
            description="Enlace personalizado (slug), SEO, envío y peso."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Enlace (slug)</label>
                <input
                  value={slug}
                  onChange={(e) =>
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                  }
                  disabled={!canEdit}
                  required
                  maxLength={120}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg disabled:opacity-60"
                />
              </div>

              {product.type === "physical" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Peso (gramos)</label>
                  <input
                    type="number"
                    min={0}
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg disabled:opacity-60"
                  />
                </div>
              )}

              {product.type === "access" && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Meses de acceso</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={accessMonths}
                    onChange={(e) => setAccessMonths(e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg disabled:opacity-60"
                  />
                </div>
              )}
            </div>

            {product.type === "physical" && (
              <label className="flex items-center gap-2 text-xs text-fg">
                <input
                  type="checkbox"
                  checked={requiresShipping}
                  onChange={(e) => setRequiresShipping(e.target.checked)}
                  disabled={!canEdit}
                />
                <span>Pedir dirección de envío al pagar</span>
              </label>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Título para buscadores (SEO)</label>
                <input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  disabled={!canEdit}
                  maxLength={160}
                  placeholder="Si queda vacío, usa el nombre del producto"
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg disabled:opacity-60"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Descripción para buscadores (SEO)</label>
                <input
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  disabled={!canEdit}
                  maxLength={320}
                  placeholder="Resumen corto para Google y redes"
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg disabled:opacity-60"
                />
              </div>
            </div>
          </AdvancedSection>

          {canEdit && (
            <div className="flex justify-end border-t border-border pt-4">
              <button
                type="submit"
                disabled={savingDetails || !stripeConfigured}
                className="min-h-[42px] rounded-md bg-accent px-5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
              >
                {savingDetails ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          )}
        </form>
      )}

      {tab === "pricing" && (
        <div className="space-y-6">
          <div className="rounded-lg border border-border bg-bg-subtle p-5">
            <h2 className="text-sm font-semibold text-fg">Active prices</h2>
            {activePrices.length === 0 ? (
              <p className="mt-2 text-xs text-fg-muted">
                No active price yet. Add one below before publishing.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {activePrices.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-bg px-3.5 py-2.5"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-fg">
                        {formatMinorCurrency(pr.amount, pr.currency)}
                        {pr.interval ? ` / ${pr.interval}` : " one-time"}
                      </p>
                      <p className="font-mono text-[11px] text-fg-muted">
                        {pr.stripe_price_id} · {pr.amount} minor units
                      </p>
                    </div>
                    <StatusBadge status="active" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {isOwner ? (
            <form
              onSubmit={submitNewPrice}
              className="space-y-4 rounded-lg border border-border bg-bg-subtle p-5"
            >
              <div>
                <h2 className="text-sm font-semibold text-fg">Set / change price (owner only)</h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Creates a new Stripe Price and archives the previous active price for that
                  currency. Amounts are never edited in place or deleted in Stripe.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Currency</label>
                  <select
                    value={priceCurrency}
                    onChange={(e) => setPriceCurrency(e.target.value as "usd" | "cop")}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm uppercase text-fg"
                  >
                    <option value="usd">USD</option>
                    <option value="cop">COP</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">
                    Amount ({priceCurrency.toUpperCase()})
                  </label>
                  <input
                    type="number"
                    required
                    step={priceCurrency === "cop" ? "1" : "0.01"}
                    min={priceCurrency === "cop" ? "1" : "0.50"}
                    value={priceAmountMajor}
                    onChange={(e) => setPriceAmountMajor(e.target.value)}
                    placeholder={priceCurrency === "cop" ? "120000" : "29.00"}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-sm text-fg"
                  />
                  {priceAmountMajor.trim() !== "" && Number(priceAmountMajor) > 0 && (
                    <p className="font-mono text-[11px] text-fg-muted">
                      Stored in Stripe as {Math.round(Number(priceAmountMajor) * 100)} minor units
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingPrice || !stripeConfigured}
                  className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
                >
                  {savingPrice ? "Updating Stripe…" : "Create new Stripe Price"}
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-lg border border-border bg-bg-subtle p-4 text-xs text-fg-muted">
              Only owners can create or change prices.
            </div>
          )}

          {archivedPrices.length > 0 && (
            <div className="rounded-lg border border-border bg-bg-subtle p-5">
              <h2 className="text-sm font-semibold text-fg">Archived price history</h2>
              <div className="mt-3 space-y-2">
                {archivedPrices.map((pr) => (
                  <div
                    key={pr.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-bg px-3.5 py-2 text-xs text-fg-muted"
                  >
                    <span className="font-mono">
                      {formatMinorCurrency(pr.amount, pr.currency)} ({pr.stripe_price_id})
                    </span>
                    <span>{formatDateTime(pr.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "images" && (
        <div className="space-y-6">
          {canEdit && (
            <div className="rounded-lg border border-border bg-bg-subtle p-5">
              <MediaUploadField
                kind="store_product_image"
                entityId={product.id}
                accept="image/jpeg,image/png,image/webp"
                label="Upload product image (R2 public)"
                hint="JPG, PNG, or WebP · max 5 MB · synced to Stripe Checkout"
                currentKey={null}
                disabled={busyImage || !stripeConfigured}
                onUploaded={async (res) => {
                  await handleImageUploaded(res.key);
                }}
              />
            </div>
          )}

          {images.length === 0 ? (
            <p className="text-sm text-fg-muted">No images uploaded yet.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((img, idx) => {
                const url = publicMediaUrl(img.r2_key);
                return (
                  <div
                    key={img.id}
                    className="space-y-3 rounded-lg border border-border bg-bg-subtle p-3.5"
                  >
                    <div className="relative aspect-square overflow-hidden rounded border border-border bg-bg">
                      {url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={url}
                          alt={img.alt || product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center font-mono text-[11px] text-fg-muted">
                          {img.r2_key}
                        </div>
                      )}
                      {idx === 0 && (
                        <span className="absolute left-2 top-2 rounded bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
                          Primary
                        </span>
                      )}
                    </div>

                    <input
                      defaultValue={img.alt}
                      disabled={!canEdit}
                      maxLength={200}
                      placeholder="Alt text…"
                      onBlur={(e) => {
                        if (e.target.value !== img.alt) {
                          void saveImageAlt(img.id, e.target.value);
                        }
                      }}
                      className="h-8 w-full rounded border border-border bg-bg px-2.5 text-xs text-fg disabled:opacity-60"
                    />

                    {canEdit && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void moveImage(idx, -1)}
                            className="flex h-11 w-11 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                            title="Move left"
                            aria-label="Move image left"
                          >
                            <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === images.length - 1}
                            onClick={() => void moveImage(idx, 1)}
                            className="flex h-11 w-11 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                            title="Move right"
                            aria-label="Move image right"
                          >
                            <ArrowRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busyImage}
                          onClick={() => void deleteImage(img.id)}
                          className="flex h-11 w-11 items-center justify-center rounded border border-border text-fg-muted hover:text-red-500 disabled:opacity-40 sm:h-7 sm:w-7"
                          title="Remove image"
                          aria-label="Remove image"
                        >
                          <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "variants" && (
        <VariantsTab
          productId={product.id}
          initialOptions={initialOptions}
          initialVariants={initialVariants}
          prices={prices}
          images={images}
          canEdit={canEdit}
          isOwner={isOwner}
          stripeConfigured={stripeConfigured}
        />
      )}

      {tab === "audit" && (
        <AuditHistoryTab tableName="store_products" rowId={product.id} />
      )}

      <AdminPreviewModal
        open={previewOpen}
        title={name || product.name}
        liveUrl={product.status === "active" ? previewHref : null}
        onClose={() => setPreviewOpen(false)}
      >
        <div className="grid gap-8 p-6 sm:grid-cols-[1.05fr_1fr] sm:p-8">
          <div>
            <div className="aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#EFE7D9]">
              {images[0] ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={publicMediaUrl(images[0].r2_key) ?? ""}
                  alt={name || product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#5A6B7E]">
                  Sin fotos todavía
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {images.slice(0, 5).map((im) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={im.id}
                    src={publicMediaUrl(im.r2_key) ?? ""}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-lg border border-[#E6E0D6] object-cover"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <span className="inline-block rounded-full bg-[#EFE7D9] px-3 py-1 text-[11px] font-medium text-[#6B5430]">
              Galene Atelier
            </span>
            <h2 className="font-serif text-3xl leading-[1.08] text-[#1F2340]">
              {name || product.name}
            </h2>
            {activePrices[0] && (
              <p className="font-mono text-xl font-semibold text-[#1F2340]">
                {formatMinorCurrency(activePrices[0].amount, activePrices[0].currency)}
              </p>
            )}
            {description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                {description}
              </p>
            )}

            {initialOptions.length > 0 && (
              <div className="space-y-3 pt-2">
                {initialOptions.map((opt) => {
                  const hasSwatches = opt.values.some((v) => Boolean(v.swatch_hex));
                  return (
                    <div key={opt.id}>
                      <p className="mb-1.5 text-xs font-medium text-[#1F2340]">{opt.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {opt.values.map((val, idx) =>
                          hasSwatches ? (
                            <span
                              key={`${opt.name}-${val.value}-${idx}`}
                              title={val.value}
                              className={`h-7 w-7 rounded-full border ${
                                idx === 0
                                  ? "border-[#C59B43] ring-2 ring-[#C59B43] ring-offset-2"
                                  : "border-black/15"
                              }`}
                              style={{ backgroundColor: val.swatch_hex ?? "#D4C9B8" }}
                            />
                          ) : (
                            <span
                              key={`${opt.name}-${val.value}-${idx}`}
                              className={`rounded-full border px-3 py-1 text-xs ${
                                idx === 0
                                  ? "border-[#C59B43] bg-[#C59B43]/15 font-medium text-[#1F2340]"
                                  : "border-[#E6E0D6] bg-white text-[#5A6B7E]"
                              }`}
                            >
                              {val.value}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2">
              <span className="inline-flex rounded-full bg-[#C59B43] px-6 py-3 text-xs font-semibold text-[#1a1408]">
                Comprar
              </span>
              <p className="mt-2.5 text-[11px] text-[#5A6B7E]">
                Pago seguro con Stripe · Apple Pay y Google Pay
              </p>
            </div>
          </div>
        </div>
      </AdminPreviewModal>
    </div>
  );
}
