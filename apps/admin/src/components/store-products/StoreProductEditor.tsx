"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Eye,
  Monitor,
  Pencil,
  Plus,
  Ruler,
  Save,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AdminRole } from "@/lib/auth";
import { formatMinorCurrency, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { inferAltFromFilename } from "@/components/posts/RichTextBlocksEditor";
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

type CharacteristicItem = { label: string; value: string };

const DEFAULT_SHIPPING_POLICY =
  "Envíos a Colombia (2–5 días hábiles) y Estados Unidos (5–8 días hábiles). Cambios y devoluciones sin costo dentro de los 15 días posteriores a la entrega si el producto está sin uso y en su empaque original.";

const DEFAULT_CARE =
  "Lavar a mano con agua fría y jabón suave. Secar a la sombra sobre superficie plana. No usar blanqueador ni secadora.";

const DEFAULT_WHY =
  "Diseñado en Colombia para acompañar tus noches con calma, materiales honestos y cero promesas exageradas.";

function parseCharacteristics(raw: unknown): CharacteristicItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { label: string; value: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).label === "string" &&
        typeof (item as Record<string, unknown>).value === "string"
    )
    .map((item) => ({ label: item.label, value: item.value }));
}

function AutoTextarea({
  value,
  onChange,
  placeholder,
  disabled,
  maxLength,
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      disabled={disabled}
      maxLength={maxLength}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`resize-none overflow-hidden bg-transparent focus:outline-none ${className ?? ""}`}
    />
  );
}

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
  initialProduct: StoreProductRow | null;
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

  const [product, setProduct] = useState<StoreProductRow | null>(initialProduct);
  const [uploadEntityId] = useState(() => initialProduct?.id ?? crypto.randomUUID());
  const [productType, setProductType] = useState<"physical" | "access">(
    initialProduct?.type === "access" ? "access" : "physical"
  );
  const [prices, setPrices] = useState<StorePriceRow[]>(initialPrices);
  const [images, setImages] = useState<StoreImageRow[]>(initialImages);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live builder UI state
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [cleanPreview, setCleanPreview] = useState(false);
  const [customSeoOpen, setCustomSeoOpen] = useState(false);

  // Product copy & specificity fields
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialProduct?.slug));
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [measurements, setMeasurements] = useState(initialProduct?.measurements ?? "");
  const [characteristics, setCharacteristics] = useState<CharacteristicItem[]>(() =>
    parseCharacteristics(initialProduct?.characteristics)
  );
  const [shippingPolicy, setShippingPolicy] = useState(
    initialProduct?.shipping_returns_policy ?? ""
  );
  const [careInstructions, setCareInstructions] = useState(
    initialProduct?.care_instructions ?? ""
  );
  const [whyWeMadeIt, setWhyWeMadeIt] = useState(initialProduct?.why_we_made_it ?? "");

  // SEO & Logistics
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seo_description ?? "");
  const [accessMonths, setAccessMonths] = useState(
    initialProduct?.access_months !== null && initialProduct?.access_months !== undefined
      ? String(initialProduct.access_months)
      : "12"
  );
  const [requiresShipping, setRequiresShipping] = useState(
    initialProduct?.requires_shipping ?? true
  );
  const [stock, setStock] = useState(
    initialProduct?.stock !== null && initialProduct?.stock !== undefined
      ? String(initialProduct.stock)
      : ""
  );
  const [weightGrams, setWeightGrams] = useState(
    initialProduct?.weight_grams !== null && initialProduct?.weight_grams !== undefined
      ? String(initialProduct.weight_grams)
      : ""
  );
  const [savingDetails, setSavingDetails] = useState(false);

  // Pricing form state (owner-only)
  const [priceCurrency, setPriceCurrency] = useState<"usd" | "cop">("cop");
  const [priceAmountMajor, setPriceAmountMajor] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);

  // Images state
  const [busyImage, setBusyImage] = useState(false);

  const effectiveSlug = (slugTouched ? slug : slugify(name)).trim() || "producto";
  const previewHref = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${effectiveSlug}`;
  const activePrices = prices.filter((p) => p.active);

  // Auto-computed SEO values (zero busywork!)
  const autoSeoTitle = (seoTitle.trim() || name.trim() || "Producto Galene").slice(0, 160);
  const autoSeoDescription = (
    seoDescription.trim() ||
    description.trim() ||
    `${name.trim() || "Producto"} — Galene Atelier`
  ).slice(0, 320);

  const safeImgIdx = Math.min(selectedImgIdx, Math.max(0, images.length - 1));
  const activeImage = images[safeImgIdx] ?? null;

  async function saveProduct(targetStatus?: "draft" | "active" | "archived") {
    if (!canEdit) return;
    if (!name.trim()) {
      setErrorMsg("Escribe un nombre para el producto.");
      return;
    }
    setSavingDetails(true);
    setToast(null);
    setErrorMsg(null);

    const nextStatus = targetStatus ?? ((product?.status as "draft" | "active" | "archived") || "draft");
    const cleanChars = characteristics
      .map((c) => ({ label: c.label.trim(), value: c.value.trim() }))
      .filter((c) => c.label.length > 0 && c.value.length > 0);

    const computedSeoTitle = (seoTitle.trim() || name.trim()).slice(0, 160) || null;
    const computedSeoDesc =
      (seoDescription.trim() || description.trim() || `${name.trim()} · Galene Atelier`).slice(
        0,
        320
      ) || null;

    try {
      // CREATE MODE (1-step live product builder!)
      if (!product) {
        let initialPrice: { amount: number; currency: "usd" | "cop" } | undefined;
        if (isOwner && priceAmountMajor.trim()) {
          const parsed = Number(priceAmountMajor.replace(/,/g, ""));
          if (!Number.isFinite(parsed) || parsed <= 0) {
            throw new Error("Ingresa un precio válido.");
          }
          initialPrice = { amount: Math.round(parsed * 100), currency: priceCurrency };
        }
        if (nextStatus === "active" && !initialPrice) {
          throw new Error("Escribe un precio en el producto antes de publicar en la tienda.");
        }

        const res = await fetch("/api/store-products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            slug: effectiveSlug,
            description: description.trim() || null,
            type: productType,
            status: nextStatus === "active" ? "active" : "draft",
            seo_title: computedSeoTitle,
            seo_description: computedSeoDesc,
            measurements: measurements.trim() || null,
            characteristics: cleanChars,
            shipping_returns_policy: shippingPolicy.trim() || null,
            care_instructions: careInstructions.trim() || null,
            why_we_made_it: whyWeMadeIt.trim() || null,
            ...(productType === "access"
              ? { access_months: accessMonths.trim() === "" ? 12 : parseInt(accessMonths, 10) }
              : {
                  requires_shipping: requiresShipping,
                  stock: stock.trim() === "" ? null : parseInt(stock, 10),
                  weight_grams: weightGrams.trim() === "" ? null : parseInt(weightGrams, 10),
                }),
            ...(images.length > 0
              ? {
                  images: images.map((img) => ({
                    r2_key: img.r2_key,
                    alt: img.alt || name.trim(),
                  })),
                }
              : {}),
            ...(initialPrice ? { initial_price: initialPrice } : {}),
          }),
        });
        const data = (await res.json()) as {
          product?: StoreProductRow;
          price?: StorePriceRow | null;
          images?: StoreImageRow[];
          error?: string;
        };
        if (!res.ok || !data.product) {
          throw new Error(data.error ?? "No se pudo crear el producto.");
        }
        setProduct(data.product);
        if (data.price) setPrices([data.price]);
        if (data.images && data.images.length > 0) setImages(data.images);
        setSlug(data.product.slug);
        setSlugTouched(true);
        setToast(
          nextStatus === "active" ? "Producto publicado en la tienda." : "Borrador guardado."
        );
        router.replace(`/products/${data.product.id}`);
        router.refresh();
        return;
      }

      // UPDATE MODE
      const res = await fetch(`/api/store-products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: effectiveSlug,
          description: description.trim() || null,
          status: nextStatus,
          seo_title: computedSeoTitle,
          seo_description: computedSeoDesc,
          measurements: measurements.trim() || null,
          characteristics: cleanChars,
          shipping_returns_policy: shippingPolicy.trim() || null,
          care_instructions: careInstructions.trim() || null,
          why_we_made_it: whyWeMadeIt.trim() || null,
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
      if (!res.ok || !data.product) throw new Error(data.error ?? "No se pudo guardar el producto.");

      setProduct(data.product);
      setCharacteristics(cleanChars);
      setToast(
        nextStatus === "active"
          ? "Producto publicado en la tienda."
          : nextStatus === "archived"
            ? "Producto archivado."
            : "Borrador guardado."
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar el producto.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function submitNewPrice(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner || !product) return;
    setSavingPrice(true);
    setToast(null);
    setErrorMsg(null);

    try {
      const parsed = Number(priceAmountMajor.replace(/,/g, ""));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("Ingresa un precio válido.");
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
      if (!res.ok || !data.price) throw new Error(data.error ?? "No se pudo actualizar el precio.");

      setPrices((prev) => [
        data.price!,
        ...prev.map((p) => (p.id === data.archivedPriceId ? { ...p, active: false } : p)),
      ]);
      setPriceAmountMajor("");
      setToast("Precio actualizado.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo actualizar el precio.");
    } finally {
      setSavingPrice(false);
    }
  }

  async function handleImageUploaded(r2Key: string, file: File) {
    const autoAlt =
      inferAltFromFilename(
        file.name,
        `${name.trim() || product?.name || "Producto Galene"} — foto ${images.length + 1}`
      ) ||
      name.trim() ||
      product?.name ||
      "Producto Galene";

    // Stage locally when product hasn't been created yet
    if (!product) {
      const staged: StoreImageRow = {
        id: crypto.randomUUID(),
        product_id: uploadEntityId,
        r2_key: r2Key,
        alt: autoAlt,
        sort: images.length,
        created_at: new Date().toISOString(),
      };
      setImages((prev) => {
        const next = [...prev, staged];
        setSelectedImgIdx(next.length - 1);
        return next;
      });
      setToast("Foto agregada con texto Alt automático.");
      return;
    }

    setBusyImage(true);
    setToast(null);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/store-products/${product.id}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ r2_key: r2Key, alt: autoAlt }),
      });
      const data = (await res.json()) as { image?: StoreImageRow; error?: string };
      if (!res.ok || !data.image) throw new Error(data.error ?? "No se pudo guardar la foto.");
      setImages((prev) => {
        const next = [...prev, data.image!];
        setSelectedImgIdx(next.length - 1);
        return next;
      });
      setToast("Foto agregada con texto Alt automático.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo agregar la foto.");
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
    setSelectedImgIdx(target);

    if (!product) return;

    const res = await fetch(`/api/store-products/${product.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", imageIds: next.map((i) => i.id) }),
    });
    if (!res.ok) {
      setImages(images);
      setErrorMsg("No se pudo reordenar las fotos.");
    }
  }

  async function saveImageAlt(imageId: string, alt: string) {
    if (!canEdit) return;
    const cleanAlt = alt.trim() || name.trim() || product?.name || "Producto Galene";
    if (!product) {
      setImages((prev) =>
        prev.map((img) => (img.id === imageId ? { ...img, alt: cleanAlt } : img))
      );
      return;
    }
    const res = await fetch(`/api/store-products/${product.id}/images`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "alt", imageId, alt: cleanAlt }),
    });
    if (res.ok) {
      setImages((prev) =>
        prev.map((img) => (img.id === imageId ? { ...img, alt: cleanAlt } : img))
      );
      setToast("Texto Alt guardado.");
    } else {
      setErrorMsg("No se pudo actualizar el texto Alt.");
    }
  }

  async function deleteImage(imageId: string) {
    if (!canEdit) return;
    if (!product) {
      setImages((prev) => prev.filter((i) => i.id !== imageId));
      setSelectedImgIdx(0);
      return;
    }
    setBusyImage(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/store-products/${product.id}/images`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId }),
      });
      if (!res.ok) throw new Error("No se pudo eliminar la foto.");
      setImages((prev) => prev.filter((i) => i.id !== imageId));
      setSelectedImgIdx(0);
      setToast("Foto eliminada.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo eliminar la foto.");
    } finally {
      setBusyImage(false);
    }
  }

  function addCharacteristic(label = "", value = "") {
    setCharacteristics((prev) => [...prev, { label, value }]);
  }

  function updateCharacteristic(index: number, patch: Partial<CharacteristicItem>) {
    setCharacteristics((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function removeCharacteristic(index: number) {
    setCharacteristics((prev) => prev.filter((_, i) => i !== index));
  }

  const isLive = product?.status === "active";

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-24 md:pb-12">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/products"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-border px-2.5 text-xs text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Productos</span>
          </Link>
          {product ? (
            <StatusBadge status={product.status} />
          ) : (
            <div className="inline-flex rounded-lg border border-border bg-bg-subtle p-0.5">
              {(
                [
                  ["physical", "Producto físico"],
                  ["access", "Acceso"],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setProductType(val)}
                  className={`min-h-[28px] rounded-md px-2.5 text-xs font-medium transition ${
                    productType === val
                      ? "bg-bg text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
          {isLive && (
            <a
              href={previewHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
            >
              <span>Ver en la tienda</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop / Mobile live toggle */}
          <div className="hidden items-center gap-0.5 rounded-lg border border-border bg-bg-subtle p-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition ${
                viewport === "mobile"
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Móvil</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition ${
                viewport === "desktop"
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Escritorio</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCleanPreview((v) => !v)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
              cleanPreview
                ? "border-accent bg-accent/15 text-fg"
                : "border-border bg-bg text-fg-muted hover:text-fg"
            }`}
          >
            {cleanPreview ? (
              <>
                <Pencil className="h-3.5 w-3.5 text-accent" />
                <span>Seguir editando</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                <span>Vista limpia</span>
              </>
            )}
          </button>

          {canEdit && (
            <>
              <button
                type="button"
                disabled={savingDetails}
                onClick={() => void saveProduct("draft")}
                className="hidden min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50 md:inline-flex"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Guardar borrador</span>
              </button>
              <button
                type="button"
                disabled={savingDetails}
                onClick={() => void saveProduct("active")}
                className="hidden min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50 md:inline-flex"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isLive ? "Guardar cambios" : "Publicar en tienda"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!stripeConfigured && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300">
          Stripe aún no está conectado en este entorno. Puedes subir fotos, editar variantes y
          guardar borradores; fijar precios o publicar requiere Stripe.
        </div>
      )}
      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* LIVE GALENE PRODUCT PAGE CANVAS */}
      <div className="flex justify-center">
        <div
          className={`@container w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] shadow-lg transition-all ${
            viewport === "mobile" ? "max-w-[390px]" : "max-w-[960px]"
          }`}
        >
          {/* Mini Galene Storefront Header */}
          <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FBF8F3] px-5 py-3">
            <span className="text-[11px] font-semibold tracking-[0.26em] text-[#1F2340]">
              GALENE · TIENDA
            </span>
            <span className="text-[11px] text-[#5A6B7E]">
              {cleanPreview ? "Vista limpia · " : "Editando producto en vivo · "}
              {viewport === "mobile" ? "Móvil" : "Escritorio"}
            </span>
          </div>

          <div className="grid gap-8 p-5 sm:p-8 @md:grid-cols-[1.05fr_1fr]">
            {/* LEFT COLUMN: LIVE PRODUCT GALLERY */}
            <div className="min-w-0 space-y-3">
              {/* Main Photo */}
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
                {activeImage && publicMediaUrl(activeImage.r2_key) ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicMediaUrl(activeImage.r2_key)!}
                    alt={activeImage.alt || name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[#8E96A4]">
                    Sube la primera foto del producto abajo
                  </div>
                )}

                {activeImage && !cleanPreview && canEdit && (
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                    {safeImgIdx === 0 && (
                      <span className="rounded-md bg-[#1F2340]/85 px-2 py-1 text-[10px] font-medium text-[#FBF8F3]">
                        Portada
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={safeImgIdx === 0}
                      onClick={() => void moveImage(safeImgIdx, -1)}
                      aria-label="Mover foto a la izquierda"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 text-[#1F2340] disabled:opacity-35"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={safeImgIdx === images.length - 1}
                      onClick={() => void moveImage(safeImgIdx, 1)}
                      aria-label="Mover foto a la derecha"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 text-[#1F2340] disabled:opacity-35"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={busyImage}
                      onClick={() => void deleteImage(activeImage.id)}
                      aria-label="Eliminar foto"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 text-red-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>

              {/* Thumbnail Strip */}
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {images.map((img, i) => {
                    const url = publicMediaUrl(img.r2_key);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedImgIdx(i)}
                        className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                          i === safeImgIdx
                            ? "border-[#B8893E]"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                      >
                        {url && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={url}
                            alt={img.alt || name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Active Photo Alt SEO + 1-click Upload (hidden in Vista limpia) */}
              {!cleanPreview && canEdit && (
                <div className="space-y-2.5">
                  {activeImage && (
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#E6E0D6] bg-white px-3 py-2">
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                        <Check className="h-2.5 w-2.5" />
                        <span>Alt SEO</span>
                      </span>
                      <input
                        key={activeImage.id}
                        defaultValue={activeImage.alt || name}
                        maxLength={200}
                        onBlur={(e) => {
                          if (e.target.value !== activeImage.alt) {
                            void saveImageAlt(activeImage.id, e.target.value);
                          }
                        }}
                        placeholder="Describe esta foto para Google…"
                        className="min-w-0 flex-1 bg-transparent text-xs text-[#1F2340] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="rounded-xl border border-dashed border-[#D8CBB8] bg-white/80 p-3">
                    <MediaUploadField
                      kind="store_product_image"
                      entityId={uploadEntityId}
                      accept="image/*"
                      label="Agregar foto del producto"
                      hint="JPG, PNG, WebP, HEIC… · Alt SEO se llena automáticamente"
                      currentKey={null}
                      disabled={busyImage}
                      onUploaded={async (res, file) => {
                        await handleImageUploaded(res.key, file);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: LIVE PRODUCT DETAILS, SPECS & POLICIES */}
            <div className="min-w-0 space-y-5">
              <span className="inline-block rounded-full bg-[#EFE7D9] px-3 py-1 text-[11px] font-medium text-[#6B5430]">
                Galene Atelier
              </span>

              {/* Product Title */}
              {cleanPreview ? (
                <h1 className="break-words font-serif text-3xl leading-[1.08] text-[#1F2340] @md:text-4xl">
                  {name || "Sin nombre"}
                </h1>
              ) : (
                <AutoTextarea
                  disabled={!canEdit}
                  maxLength={200}
                  value={name}
                  onChange={setName}
                  placeholder="Nombre del producto…"
                  className="w-full break-words font-serif text-3xl leading-[1.08] text-[#1F2340] placeholder:text-[#B8B2A6] @md:text-4xl"
                />
              )}

              {/* Live Price Display (or inline Price input when creating!) */}
              <div className="flex flex-wrap items-center gap-2">
                {activePrices.length > 0 ? (
                  activePrices.map((pr) => (
                    <span
                      key={pr.id}
                      className="font-mono text-lg font-semibold text-[#1F2340]"
                    >
                      {formatMinorCurrency(pr.amount, pr.currency)}
                    </span>
                  ))
                ) : !product && isOwner && !cleanPreview ? (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E6D9C2] bg-white px-3 py-2">
                    <select
                      aria-label="Moneda"
                      value={priceCurrency}
                      onChange={(e) => setPriceCurrency(e.target.value as "usd" | "cop")}
                      className="bg-transparent text-xs font-semibold text-[#6B5430] focus:outline-none"
                    >
                      <option value="cop">COP $</option>
                      <option value="usd">USD $</option>
                    </select>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={priceAmountMajor}
                      onChange={(e) => setPriceAmountMajor(e.target.value)}
                      placeholder={priceCurrency === "cop" ? "149000" : "48.00"}
                      className="w-28 bg-transparent font-mono text-base font-semibold text-[#1F2340] placeholder:font-normal placeholder:text-[#A3AAB5] focus:outline-none"
                    />
                  </div>
                ) : priceAmountMajor.trim() ? (
                  <span className="font-mono text-lg font-semibold text-[#1F2340]">
                    {priceCurrency.toUpperCase()} {priceAmountMajor}
                  </span>
                ) : (
                  <span className="text-xs italic text-[#8E96A4]">
                    Agrega un precio para poder publicar
                  </span>
                )}
              </div>

              {/* Description */}
              {cleanPreview ? (
                description.trim() ? (
                  <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-[#5A6B7E]">
                    {description}
                  </p>
                ) : null
              ) : (
                <AutoTextarea
                  disabled={!canEdit}
                  maxLength={4000}
                  value={description}
                  onChange={setDescription}
                  placeholder="Describe el producto, sensación, beneficios… (también se usa para Google SEO)"
                  className="w-full break-words text-[15px] leading-relaxed text-[#5A6B7E] placeholder:text-[#9CA3AF]"
                />
              )}

              {/* Live Options / Swatches Preview */}
              {initialOptions.length > 0 && (
                <div className="space-y-3 pt-1">
                  {initialOptions.map((opt) => (
                    <div key={opt.id} className="space-y-1.5">
                      <p className="text-xs font-medium text-[#1F2340]">{opt.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {opt.values.map((val, idx) =>
                          val.swatch_hex ? (
                            <span
                              key={`${opt.id}-${val.value}-${idx}`}
                              title={val.value}
                              className="h-7 w-7 rounded-full border border-black/15"
                              style={{ backgroundColor: val.swatch_hex }}
                            />
                          ) : (
                            <span
                              key={`${opt.id}-${val.value}-${idx}`}
                              className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1 text-xs text-[#1F2340]"
                            >
                              {val.value}
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Simulated Storefront CTA */}
              <div className="pt-1">
                <div className="flex min-h-[46px] items-center justify-center rounded-full bg-[#1F2340] px-6 text-sm font-medium text-[#FBF8F3] opacity-90">
                  Comprar ahora
                </div>
                <p className="mt-2 text-[11px] text-[#5A6B7E]">
                  Pago seguro con Stripe · Apple Pay y Google Pay · envío a EE. UU. y Colombia
                </p>
              </div>

              {/* PER-PRODUCT SPECIFICITY & POLICIES ACCORDIONS */}
              <div className="divide-y divide-[#E6E0D6] border-t border-[#E6E0D6] pt-2">
                {/* 1. Características */}
                <details open className="py-3.5">
                  <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                    Características
                  </summary>
                  {cleanPreview ? (
                    characteristics.length > 0 ? (
                      <dl className="mt-3 space-y-2 text-xs">
                        {characteristics.map((c, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between gap-3 border-b border-[#E6E0D6]/60 pb-1.5 last:border-b-0"
                          >
                            <dt className="font-medium text-[#1F2340]">{c.label}</dt>
                            <dd className="text-right text-[#5A6B7E]">{c.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs italic text-[#8E96A4]">Sin características</p>
                    )
                  ) : (
                    <div className="mt-3 space-y-2">
                      {characteristics.map((c, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            value={c.label}
                            onChange={(e) =>
                              updateCharacteristic(idx, { label: e.target.value })
                            }
                            disabled={!canEdit}
                            placeholder="Ej. Material"
                            className="h-9 w-2/5 rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs font-medium text-[#1F2340]"
                          />
                          <input
                            value={c.value}
                            onChange={(e) =>
                              updateCharacteristic(idx, { value: e.target.value })
                            }
                            disabled={!canEdit}
                            placeholder="Ej. Seda Mulberry 22 momme"
                            className="h-9 flex-1 rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#2B3050]"
                          />
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => removeCharacteristic(idx)}
                              aria-label="Quitar característica"
                              className="flex h-9 w-8 items-center justify-center rounded-md border border-[#E6E0D6] bg-white text-[#8E96A4] hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => addCharacteristic()}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D8CBB8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B5430] hover:border-[#B8893E]"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Agregar característica</span>
                          </button>
                          {characteristics.length === 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCharacteristics([
                                  { label: "Material", value: "" },
                                  { label: "Origen", value: "Hecho en Colombia" },
                                ])
                              }
                              className="text-[11px] text-[#6B5430] hover:underline"
                            >
                              + Usar plantilla base
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </details>

                {/* 2. Medidas y dimensiones */}
                <details open className="py-3.5">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#1F2340]">
                    <Ruler className="h-3.5 w-3.5 text-[#B8893E]" />
                    <span>Medidas y dimensiones</span>
                  </summary>
                  {cleanPreview ? (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#5A6B7E]">
                      {measurements.trim() || "Sin medidas registradas."}
                    </p>
                  ) : (
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      maxLength={2000}
                      value={measurements}
                      onChange={(e) => setMeasurements(e.target.value)}
                      placeholder="Ej. 22 cm × 10 cm · Banda elástica ajustable · Peso aprox. 45 g"
                      className="mt-2.5 w-full rounded-lg border border-[#E6E0D6] bg-white px-3 py-2 text-xs leading-relaxed text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  )}
                </details>

                {/* 3. Envío y devoluciones (per product) */}
                <details open className="py-3.5">
                  <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                    Envío y devoluciones
                  </summary>
                  {cleanPreview ? (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#5A6B7E]">
                      {shippingPolicy.trim() || DEFAULT_SHIPPING_POLICY}
                    </p>
                  ) : (
                    <div className="mt-2.5 space-y-1.5">
                      <textarea
                        rows={3}
                        disabled={!canEdit}
                        maxLength={4000}
                        value={shippingPolicy}
                        onChange={(e) => setShippingPolicy(e.target.value)}
                        placeholder={DEFAULT_SHIPPING_POLICY}
                        className="w-full rounded-lg border border-[#E6E0D6] bg-white px-3 py-2 text-xs leading-relaxed text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                      />
                      {canEdit && !shippingPolicy.trim() && (
                        <button
                          type="button"
                          onClick={() => setShippingPolicy(DEFAULT_SHIPPING_POLICY)}
                          className="text-[11px] font-medium text-[#6B5430] hover:underline"
                        >
                          Usar política estándar de Galene
                        </button>
                      )}
                    </div>
                  )}
                </details>

                {/* 4. Cuidado */}
                <details className="py-3.5">
                  <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                    Cuidado
                  </summary>
                  {cleanPreview ? (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#5A6B7E]">
                      {careInstructions.trim() || DEFAULT_CARE}
                    </p>
                  ) : (
                    <div className="mt-2.5 space-y-1.5">
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        maxLength={4000}
                        value={careInstructions}
                        onChange={(e) => setCareInstructions(e.target.value)}
                        placeholder={DEFAULT_CARE}
                        className="w-full rounded-lg border border-[#E6E0D6] bg-white px-3 py-2 text-xs leading-relaxed text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                      />
                      {canEdit && !careInstructions.trim() && (
                        <button
                          type="button"
                          onClick={() => setCareInstructions(DEFAULT_CARE)}
                          className="text-[11px] font-medium text-[#6B5430] hover:underline"
                        >
                          Usar cuidado estándar
                        </button>
                      )}
                    </div>
                  )}
                </details>

                {/* 5. Por qué lo hicimos */}
                <details className="py-3.5">
                  <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                    Por qué lo hicimos
                  </summary>
                  {cleanPreview ? (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#5A6B7E]">
                      {whyWeMadeIt.trim() || DEFAULT_WHY}
                    </p>
                  ) : (
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      maxLength={2000}
                      value={whyWeMadeIt}
                      onChange={(e) => setWhyWeMadeIt(e.target.value)}
                      placeholder={DEFAULT_WHY}
                      className="mt-2.5 w-full rounded-lg border border-[#E6E0D6] bg-white px-3 py-2 text-xs leading-relaxed text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  )}
                </details>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* VARIANTS, COLORS, SIZES & STOCK (available right after first save) */}
      {product ? (
        <div className="mx-auto max-w-[960px] rounded-xl border border-border bg-bg p-5">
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
        </div>
      ) : (
        <div className="mx-auto max-w-[960px] rounded-xl border border-dashed border-border bg-bg-subtle/40 px-5 py-4 text-xs text-fg-muted">
          Guarda el borrador una vez para agregar colores, tallas o variantes con stock individual.
        </div>
      )}

      {/* BASE PRICE (Owner, edit mode) */}
      {isOwner && product && (
        <div className="mx-auto max-w-[960px] space-y-3 rounded-xl border border-border bg-bg p-5">
          <div>
            <h2 className="text-sm font-semibold text-fg">Precio base del producto</h2>
            <p className="text-xs text-fg-muted">
              Define o actualiza el precio en COP o USD. Se sincroniza automáticamente con pagos.
            </p>
          </div>
          <form onSubmit={(e) => void submitNewPrice(e)} className="flex flex-wrap items-end gap-2">
            <select
              value={priceCurrency}
              onChange={(e) => setPriceCurrency(e.target.value as "usd" | "cop")}
              className="h-10 rounded-md border border-border bg-bg px-3 text-xs text-fg"
            >
              <option value="cop">COP ($)</option>
              <option value="usd">USD ($)</option>
            </select>
            <input
              type="text"
              inputMode="decimal"
              value={priceAmountMajor}
              onChange={(e) => setPriceAmountMajor(e.target.value)}
              placeholder={priceCurrency === "cop" ? "149000" : "48.00"}
              className="h-10 w-40 rounded-md border border-border bg-bg px-3 text-sm text-fg"
            />
            <button
              type="submit"
              disabled={savingPrice || !priceAmountMajor.trim()}
              className="h-10 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
            >
              {savingPrice ? "Guardando…" : "Actualizar precio"}
            </button>
          </form>
        </div>
      )}

      {/* AUTO-SEO & IMAGE ALT CARD */}
      <div className="mx-auto max-w-[960px] space-y-4 rounded-xl border border-border bg-bg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Search className="h-4 w-4 text-accent" />
            <p className="text-xs font-semibold text-fg">Google, SEO y accesibilidad</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              <span>Se llena automáticamente</span>
            </span>
            {images.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <Check className="h-3 w-3" />
                <span>
                  {images.length} {images.length === 1 ? "foto" : "fotos"} con Alt SEO
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCustomSeoOpen((v) => !v)}
            className="text-xs font-medium text-accent hover:underline"
          >
            {customSeoOpen ? "Ocultar ajustes SEO" : "Personalizar SEO (opcional)"}
          </button>
        </div>

        <div className="space-y-0.5 rounded-lg border border-border bg-bg-subtle/40 p-3.5">
          <p className="truncate font-mono text-[11px] text-fg-muted">
            {webBaseUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/tienda/{effectiveSlug}
          </p>
          <p className="truncate text-sm font-medium text-blue-600 dark:text-blue-400">
            {autoSeoTitle} · Galene
          </p>
          <p className="line-clamp-2 text-xs text-fg-muted">{autoSeoDescription}</p>
        </div>

        {customSeoOpen && (
          <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg">Enlace (slug)</label>
              <input
                value={slugTouched ? slug : slugify(name)}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                disabled={!canEdit}
                maxLength={120}
                className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg">Título para Google (SEO)</label>
              <input
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                disabled={!canEdit}
                maxLength={160}
                placeholder={`Automático: ${name}`}
                className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-medium text-fg">
                Descripción para Google (SEO)
              </label>
              <input
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                disabled={!canEdit}
                maxLength={320}
                placeholder={`Automático: ${autoSeoDescription.slice(0, 80)}…`}
                className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
              />
            </div>
          </div>
        )}
      </div>

      {/* ADVANCED OPTIONS */}
      <div className="mx-auto max-w-[960px]">
        <AdvancedSection
          title="Opciones avanzadas"
          description="Logística física, historial de cambios y archivar producto."
        >
          {(product?.type ?? productType) === "physical" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex items-center gap-2 text-xs text-fg">
                <input
                  type="checkbox"
                  checked={requiresShipping}
                  onChange={(e) => setRequiresShipping(e.target.checked)}
                  disabled={!canEdit}
                />
                <span>Requiere envío físico</span>
              </label>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Stock general</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  disabled={!canEdit}
                  className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Peso (gramos)</label>
                <input
                  type="number"
                  min={0}
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  disabled={!canEdit}
                  className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="block text-xs text-fg-muted">Meses de acceso</label>
              <input
                type="number"
                min={1}
                max={120}
                value={accessMonths}
                onChange={(e) => setAccessMonths(e.target.value)}
                disabled={!canEdit}
                className="h-9 w-36 rounded-md border border-border bg-bg px-3 text-xs text-fg"
              />
            </div>
          )}

          {product && (
            <div className="border-t border-border pt-3">
              <AuditHistoryTab tableName="store_products" rowId={product.id} />
            </div>
          )}

          {canEdit && product && product.status !== "archived" && (
            <div className="border-t border-border pt-3">
              <button
                type="button"
                disabled={savingDetails}
                onClick={() => void saveProduct("archived")}
                className="min-h-[36px] rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
              >
                Archivar producto
              </button>
            </div>
          )}
        </AdvancedSection>
      </div>

      {/* Mobile sticky bar */}
      {canEdit && (
        <div className="admin-mobile-bar flex items-center gap-2">
          <button
            type="button"
            disabled={savingDetails}
            onClick={() => void saveProduct("draft")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Borrador</span>
          </button>
          <button
            type="button"
            disabled={savingDetails}
            onClick={() => void saveProduct("active")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isLive ? "Guardar" : "Publicar"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
