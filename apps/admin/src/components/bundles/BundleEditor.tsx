"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Monitor,
  Pencil,
  Plus,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import {
  addBundleItemAction,
  createBundleAction,
  removeBundleItemAction,
  reorderBundleItemsAction,
  setBundleTagWeightAction,
  updateBundleAction,
  updateBundleItemQuantityAction,
} from "@/app/actions/admin";
import { formatMinorCurrency, publicMediaUrl, slugify } from "@/lib/format";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { MediaUploadField } from "@/components/MediaUploadField";
import { StatusBadge } from "@/components/StatusBadge";

type BundleRow = Database["public"]["Tables"]["bundles"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type ProductRow = Database["public"]["Tables"]["products"]["Row"];
type TriggerTagRow = Database["public"]["Tables"]["trigger_tags"]["Row"];
type BundleItemRow = Database["public"]["Tables"]["bundle_items"]["Row"];
type WeightRow = Database["public"]["Tables"]["bundle_tag_weights"]["Row"];

export function BundleEditor({
  initialBundle,
  pillars,
  allProducts,
  initialItems,
  triggerTags,
  initialWeights,
  role,
}: {
  initialBundle: BundleRow | null;
  pillars: PillarRow[];
  allProducts: ProductRow[];
  initialItems: BundleItemRow[];
  triggerTags: TriggerTagRow[];
  initialWeights: WeightRow[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";

  const [bundle, setBundle] = useState<BundleRow | null>(initialBundle);
  const [draftEntityId] = useState(() => initialBundle?.id ?? crypto.randomUUID());
  const [titleEs, setTitleEs] = useState(
    initialBundle?.title_es || initialBundle?.title || ""
  );
  const [titleEn, setTitleEn] = useState(initialBundle?.title || "");
  const [slug, setSlug] = useState(initialBundle?.slug || "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialBundle));
  const [descriptionEs, setDescriptionEs] = useState(
    initialBundle?.description_es || initialBundle?.description || ""
  );
  const [descriptionEn, setDescriptionEn] = useState(initialBundle?.description || "");
  const [pillar, setPillar] = useState(initialBundle?.pillar ?? pillars[0]?.slug ?? "");
  const [priceDollars, setPriceDollars] = useState(
    initialBundle?.price_cents != null ? (initialBundle.price_cents / 100).toFixed(2) : ""
  );
  const [discountCode, setDiscountCode] = useState(initialBundle?.discount_code ?? "");
  const [url, setUrl] = useState(initialBundle?.url ?? "");
  const [heroImageKey, setHeroImageKey] = useState<string | null>(
    initialBundle?.hero_image_key ?? null
  );
  const [heroImageAlt, setHeroImageAlt] = useState(initialBundle?.hero_image_alt ?? "");
  const [characteristics, setCharacteristics] = useState<string[]>(() =>
    Array.isArray(initialBundle?.characteristics)
      ? (initialBundle.characteristics as unknown[]).filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0
        )
      : []
  );
  const [newChar, setNewChar] = useState("");
  const [measurements, setMeasurements] = useState(initialBundle?.measurements ?? "");
  const [careInstructions, setCareInstructions] = useState(
    initialBundle?.care_instructions ?? ""
  );
  const [shippingReturnsPolicy, setShippingReturnsPolicy] = useState(
    initialBundle?.shipping_returns_policy ?? ""
  );
  const [whyWeMadeIt, setWhyWeMadeIt] = useState(initialBundle?.why_we_made_it ?? "");
  const [seoTitle, setSeoTitle] = useState(initialBundle?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initialBundle?.seo_description ?? "");
  const [claimsReviewed, setClaimsReviewed] = useState(
    initialBundle?.claims_reviewed ?? false
  );

  const [items, setItems] = useState<BundleItemRow[]>(initialItems);
  const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
  const [weights, setWeights] = useState<Map<string, number>>(
    () => new Map(initialWeights.map((w) => [w.tag_slug, w.weight]))
  );

  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [cleanPreview, setCleanPreview] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isEditing = canEdit && !cleanPreview;
  const productMap = useMemo(() => new Map(allProducts.map((p) => [p.id, p])), [allProducts]);

  const includedProductIds = useMemo(() => {
    if (bundle) return new Set(items.map((i) => i.product_id));
    return new Set(pendingProductIds);
  }, [bundle, items, pendingProductIds]);

  const availableProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return allProducts.filter(
      (p) =>
        !includedProductIds.has(p.id) &&
        (!q ||
          (p.name_es || p.name).toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.slug.includes(q))
    );
  }, [allProducts, includedProductIds, productQuery]);

  const heroUrl = publicMediaUrl(heroImageKey);
  const parsedPriceCents =
    priceDollars.trim() !== "" && Number.isFinite(Number(priceDollars))
      ? Math.max(0, Math.round(Number(priceDollars) * 100))
      : null;

  async function handleSave(nextStatus?: "draft" | "published" | "archived") {
    if (!canEdit) return;
    const cleanTitle = titleEs.trim() || titleEn.trim();
    if (!cleanTitle) {
      setErrorMsg("Escribe un nombre para el paquete.");
      return;
    }
    const cleanSlug = (slugTouched ? slugify(slug) : slugify(cleanTitle)) || slugify(cleanTitle);
    if (!cleanSlug) {
      setErrorMsg("El enlace (slug) no es válido.");
      return;
    }

    setSaving(true);
    setToast(null);
    setErrorMsg(null);

    try {
      const effectiveAlt =
        heroImageAlt.trim() || (cleanTitle ? `${cleanTitle} — Paquete Galene` : null);
      const effectiveSeoTitle = seoTitle.trim() || `${cleanTitle} | Galene`.slice(0, 120);
      const effectiveSeoDesc =
        seoDescription.trim() ||
        (descriptionEs.trim() || descriptionEn.trim()).slice(0, 160) ||
        null;
      const cleanChars = characteristics.map((c) => c.trim()).filter(Boolean);

      if (!bundle) {
        const res = await createBundleAction({
          title: titleEn.trim() || cleanTitle,
          title_es: cleanTitle,
          slug: cleanSlug,
          description: descriptionEn.trim() || descriptionEs.trim() || null,
          description_es: descriptionEs.trim() || null,
          pillar: pillar || null,
          price_cents: parsedPriceCents,
          discount_code: discountCode.trim() || null,
          url: url.trim() || null,
          hero_image_key: heroImageKey,
          hero_image_alt: effectiveAlt,
          characteristics: cleanChars,
          measurements: measurements.trim() || null,
          care_instructions: careInstructions.trim() || null,
          shipping_returns_policy: shippingReturnsPolicy.trim() || null,
          why_we_made_it: whyWeMadeIt.trim() || null,
          seo_title: effectiveSeoTitle,
          seo_description: effectiveSeoDesc,
          claims_reviewed: claimsReviewed,
          status: nextStatus ?? "draft",
        });

        if (res.error || !res.data) {
          throw new Error(res.error ?? "No se pudo crear el paquete.");
        }

        const created = res.data;
        // Attach any products selected before initial save
        const added: BundleItemRow[] = [];
        for (let i = 0; i < pendingProductIds.length; i++) {
          const itemRes = await addBundleItemAction(created.id, pendingProductIds[i], i);
          if (itemRes.data) added.push(itemRes.data);
        }

        setBundle(created);
        setItems(added);
        setPendingProductIds([]);
        setToast("Paquete creado. Ya aparece en Productos.");
        router.replace(`/bundles/${created.id}`);
        router.refresh();
      } else {
        const res = await updateBundleAction(bundle.id, {
          title: titleEn.trim() || cleanTitle,
          title_es: cleanTitle,
          slug: cleanSlug,
          description: descriptionEn.trim() || descriptionEs.trim() || null,
          description_es: descriptionEs.trim() || null,
          pillar: pillar || null,
          price_cents: parsedPriceCents,
          discount_code: discountCode.trim() || null,
          url: url.trim() || null,
          hero_image_key: heroImageKey,
          hero_image_alt: effectiveAlt,
          characteristics: cleanChars,
          measurements: measurements.trim() || null,
          care_instructions: careInstructions.trim() || null,
          shipping_returns_policy: shippingReturnsPolicy.trim() || null,
          why_we_made_it: whyWeMadeIt.trim() || null,
          seo_title: effectiveSeoTitle,
          seo_description: effectiveSeoDesc,
          claims_reviewed: claimsReviewed,
          ...(nextStatus ? { status: nextStatus } : {}),
        });
        if (res.error || !res.data) {
          throw new Error(res.error ?? "No se pudo guardar el paquete.");
        }
        setBundle(res.data);
        setToast(
          nextStatus === "published"
            ? "Paquete publicado."
            : nextStatus === "draft"
              ? "Paquete movido a borrador."
              : "Cambios guardados."
        );
        router.refresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo guardar el paquete.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddItem(productId: string) {
    if (!canEdit) return;
    if (!bundle) {
      setPendingProductIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
      return;
    }
    const res = await addBundleItemAction(bundle.id, productId, items.length);
    if (res.data) {
      setItems((prev) => [...prev, res.data!]);
      router.refresh();
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  }

  async function handleRemoveItem(productId: string) {
    if (!canEdit) return;
    if (!bundle) {
      setPendingProductIds((prev) => prev.filter((id) => id !== productId));
      return;
    }
    const res = await removeBundleItemAction(bundle.id, productId);
    if (!res.error) {
      setItems((prev) => prev.filter((i) => i.product_id !== productId));
      router.refresh();
    }
  }

  async function handleQuantity(productId: string, nextQty: number) {
    if (!canEdit || !bundle || nextQty < 1) return;
    const res = await updateBundleItemQuantityAction(bundle.id, productId, nextQty);
    if (!res.error) {
      setItems((prev) =>
        prev.map((i) => (i.product_id === productId ? { ...i, quantity: nextQty } : i))
      );
    }
  }

  async function handleMoveItem(index: number, delta: -1 | 1) {
    if (!canEdit || !bundle) return;
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const reindexed = next.map((item, i) => ({ ...item, sort: i }));
    setItems(reindexed);
    await reorderBundleItemsAction(
      bundle.id,
      reindexed.map((i) => ({ product_id: i.product_id, sort: i.sort }))
    );
  }

  async function handleTagWeight(tagSlug: string, weight: number) {
    if (!canEdit || !bundle) return;
    const next = new Map(weights);
    if (weight <= 0) next.delete(tagSlug);
    else next.set(tagSlug, weight);
    setWeights(next);
    await setBundleTagWeightAction(bundle.id, tagSlug, weight);
  }

  const displayedItems = bundle
    ? items.map((i) => ({
        productId: i.product_id,
        quantity: i.quantity,
        product: productMap.get(i.product_id) ?? null,
      }))
    : pendingProductIds.map((id) => ({
        productId: id,
        quantity: 1,
        product: productMap.get(id) ?? null,
      }));

  const currentStatus = bundle?.status ?? "draft";
  const pillarLabel =
    pillars.find((p) => p.slug === pillar)?.title_es ||
    pillars.find((p) => p.slug === pillar)?.title ||
    "Paquete curado";

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Sticky Top Action Bar */}
      <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3]/95 p-3 shadow-sm backdrop-blur">
        <div className="flex items-center gap-2.5">
          <Link
            href="/products"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DDD5C7] bg-white px-2.5 text-xs font-medium text-[#1F2340] hover:border-[#B8893E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Productos</span>
          </Link>
          <StatusBadge status={currentStatus} />
          <span className="hidden text-xs text-[#5A6B7E] sm:inline">
            {displayedItems.length}{" "}
            {displayedItems.length === 1 ? "producto incluido" : "productos incluidos"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Viewport switcher */}
          <div className="inline-flex rounded-lg border border-[#DDD5C7] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium ${
                viewport === "desktop"
                  ? "bg-[#161A31] text-[#F6F1E9]"
                  : "text-[#5A6B7E] hover:text-[#1F2340]"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Escritorio</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium ${
                viewport === "mobile"
                  ? "bg-[#161A31] text-[#F6F1E9]"
                  : "text-[#5A6B7E] hover:text-[#1F2340]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Móvil</span>
            </button>
          </div>

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setCleanPreview((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                  cleanPreview
                    ? "border-[#161A31] bg-[#161A31] text-[#E9CD92]"
                    : "border-[#DDD5C7] bg-white text-[#1F2340] hover:border-[#B8893E]"
                }`}
              >
                {cleanPreview ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{cleanPreview ? "Editar" : "Vista limpia"}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#161A31] px-3.5 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#E9CD92]" />
                <span>{saving ? "Guardando…" : bundle ? "Guardar" : "Crear paquete"}</span>
              </button>

              {bundle && currentStatus !== "published" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("published")}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#B8893E] px-3 text-xs font-semibold text-[#161A31] hover:opacity-90 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Publicar</span>
                </button>
              )}
              {bundle && currentStatus === "published" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("draft")}
                  className="inline-flex h-8 items-center rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs font-medium text-[#5A6B7E] hover:text-[#1F2340]"
                >
                  Pasar a borrador
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Live Galene Storefront Bundle Canvas */}
      <div
        className={`mx-auto rounded-3xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340] shadow-sm transition-all sm:p-8 ${
          viewport === "mobile" ? "max-w-[390px]" : "w-full"
        }`}
      >
        <div
          className={`grid gap-8 ${
            viewport === "mobile" ? "grid-cols-1" : "lg:grid-cols-12"
          }`}
        >
          {/* Left: Square Hero Photo */}
          <div className={viewport === "mobile" ? "" : "lg:col-span-5"}>
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD]">
              {heroUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={heroUrl}
                  alt={titleEs || "Paquete Galene"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                  <Layers className="h-10 w-10 text-[#B8893E]/60" />
                  <p className="mt-3 font-serif text-xl text-[#1F2340]/70">
                    {titleEs || "Foto del paquete"}
                  </p>
                  <p className="mt-1 text-xs text-[#5A6B7E]">Formato cuadrado 1:1 recomendado</p>
                </div>
              )}

              <span className="absolute left-3 top-3 rounded-full bg-[#B8893E] px-3 py-1 text-[11px] font-semibold text-[#161A31]">
                Paquete · {pillarLabel}
              </span>
            </div>

            {isEditing && (
              <div className="mt-3 space-y-2.5">
                <MediaUploadField
                  kind="bundle"
                  entityId={bundle?.id ?? draftEntityId}
                  visibility="free"
                  accept="image/jpeg,image/png,image/webp"
                  label="Foto principal del paquete"
                  hint="JPG, PNG o WebP · Formato cuadrado recomendado"
                  currentKey={heroImageKey}
                  onUploaded={(res, file) => {
                    setHeroImageKey(res.key);
                    if (!heroImageAlt.trim()) {
                      const base = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
                      setHeroImageAlt(
                        titleEs.trim() ? `${titleEs.trim()} — Paquete Galene` : base
                      );
                    }
                  }}
                />
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-[#5A6B7E]">
                    Texto alternativo SEO de la foto (auto-completado)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={heroImageAlt}
                    onChange={(e) => setHeroImageAlt(e.target.value)}
                    placeholder={
                      titleEs.trim() ? `${titleEs.trim()} — Paquete Galene` : "Descripción breve de la imagen"
                    }
                    className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] placeholder:text-[#9AA3B8] focus:border-[#B8893E] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: Storefront Bundle Copy, Pricing & Included Products */}
          <div className={`space-y-5 ${viewport === "mobile" ? "" : "lg:col-span-7"}`}>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8A6528]">
                  Galene · Paquete curado
                </span>
                {isEditing && pillars.length > 0 && (
                  <select
                    value={pillar}
                    onChange={(e) => setPillar(e.target.value)}
                    className="h-7 rounded-full border border-[#DDD5C7] bg-white px-2.5 text-[11px] text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                  >
                    <option value="">Sin pilar</option>
                    {pillars.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title_es || p.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {isEditing ? (
                <input
                  type="text"
                  maxLength={200}
                  value={titleEs}
                  onChange={(e) => {
                    setTitleEs(e.target.value);
                    if (!slugTouched) setSlug(slugify(e.target.value));
                  }}
                  placeholder="Nombre del paquete (ej. Ritual de las 4am)"
                  className="w-full border-b border-transparent bg-transparent font-serif text-3xl font-medium leading-tight text-[#1F2340] placeholder:text-[#9AA3B8] focus:border-[#B8893E] focus:outline-none"
                />
              ) : (
                <h1 className="font-serif text-3xl font-medium leading-tight text-[#1F2340]">
                  {titleEs || "Paquete sin título"}
                </h1>
              )}

              {/* Price + Discount Code Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isEditing ? (
                  <>
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5">
                      <span className="text-xs font-medium text-[#5A6B7E]">USD $</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={priceDollars}
                        onChange={(e) => setPriceDollars(e.target.value)}
                        placeholder="89.00"
                        className="w-24 bg-transparent font-mono text-sm font-semibold text-[#1F2340] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5">
                      <Tag className="h-3.5 w-3.5 text-[#8A6528]" />
                      <input
                        type="text"
                        maxLength={60}
                        value={discountCode}
                        onChange={(e) => setDiscountCode(e.target.value)}
                        placeholder="Código descuento (opcional)"
                        className="w-40 bg-transparent text-xs text-[#1F2340] placeholder:text-[#9AA3B8] focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <span className="font-serif text-2xl font-medium text-[#1F2340]">
                      {parsedPriceCents != null
                        ? formatMinorCurrency(parsedPriceCents, "usd")
                        : "Precio por definir"}
                    </span>
                    {discountCode.trim() && (
                      <span className="rounded-full border border-[#D8C5A0] bg-[#F4EFE6] px-3 py-1 font-mono text-xs font-semibold text-[#8A6528]">
                        Código: {discountCode.trim()}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Description */}
            {isEditing ? (
              <textarea
                rows={4}
                maxLength={2000}
                value={descriptionEs}
                onChange={(e) => setDescriptionEs(e.target.value)}
                placeholder="Cuenta por qué estos productos funcionan juntos y cómo acompañan la noche…"
                className="w-full rounded-xl border border-[#E6DFD3] bg-white/80 px-3.5 py-2.5 text-sm leading-relaxed text-[#2B3050] placeholder:text-[#9AA3B8] focus:border-[#B8893E] focus:outline-none"
              />
            ) : (
              descriptionEs.trim() && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#2B3050]">
                  {descriptionEs}
                </p>
              )
            )}

            {/* Included Products in this Bundle */}
            <div className="space-y-3 rounded-2xl border border-[#E6D9C2] bg-white p-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6528]">
                  Qué incluye este paquete ({displayedItems.length})
                </p>
              </div>

              {displayedItems.length === 0 ? (
                <p className="py-3 text-xs text-[#5A6B7E]">
                  Agrega abajo los productos que hacen parte de este paquete.
                </p>
              ) : (
                <div className="divide-y divide-[#EFE7D9]">
                  {displayedItems.map((entry, idx) => {
                    const p = entry.product;
                    const pThumb = publicMediaUrl(p?.image_key ?? null);
                    return (
                      <div
                        key={entry.productId}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E6E0D6] bg-[#F4EFE6]">
                            {pThumb ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={pThumb}
                                alt={p?.name_es || p?.name || ""}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#B8893E]">
                                <Layers className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#1F2340]">
                              {p?.name_es || p?.name || "Producto"}
                            </p>
                            <p className="text-[11px] text-[#5A6B7E]">
                              Cantidad: {entry.quantity}
                            </p>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="flex shrink-0 items-center gap-1">
                            {bundle && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleQuantity(
                                      entry.productId,
                                      Math.max(1, entry.quantity - 1)
                                    )
                                  }
                                  className="h-7 w-7 rounded-md border border-[#E6E0D6] text-xs font-semibold hover:bg-[#F4EFE6]"
                                >
                                  −
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleQuantity(entry.productId, entry.quantity + 1)
                                  }
                                  className="h-7 w-7 rounded-md border border-[#E6E0D6] text-xs font-semibold hover:bg-[#F4EFE6]"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void handleMoveItem(idx, -1)}
                                  className="rounded p-1 text-[#5A6B7E] hover:bg-[#F4EFE6] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === displayedItems.length - 1}
                                  onClick={() => void handleMoveItem(idx, 1)}
                                  className="rounded p-1 text-[#5A6B7E] hover:bg-[#F4EFE6] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleRemoveItem(entry.productId)}
                              className="rounded p-1 text-red-600 hover:bg-red-50"
                              title="Quitar del paquete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Search & Add Product */}
              {isEditing && (
                <div className="space-y-2 border-t border-[#EFE7D9] pt-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A6B7E]" />
                    <input
                      type="text"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Buscar producto para añadir al paquete…"
                      className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-[#FBF8F3] pl-8 pr-3 text-xs text-[#1F2340] placeholder:text-[#8E98A8] focus:border-[#B8893E] focus:outline-none"
                    />
                  </div>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                    {availableProducts.slice(0, 12).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => void handleAddItem(p.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#DDD5C7] bg-[#FBF8F3] px-2.5 py-1 text-[11px] font-medium text-[#1F2340] hover:border-[#B8893E] hover:bg-[#F4EFE6]"
                      >
                        <Plus className="h-3 w-3 text-[#8A6528]" />
                        <span>{p.name_es || p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Storefront Specifications & Policies (Full parity with Galene Atelier) */}
            <div className="space-y-3 border-t border-[#E6D9C2] pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6528]">
                Especificaciones y políticas del paquete
              </p>

              {/* Characteristics */}
              <div className="rounded-2xl border border-[#E6D9C2] bg-white p-4">
                <p className="text-xs font-semibold text-[#1F2340]">Características destacadas</p>
                {characteristics.length > 0 && (
                  <ul className="mt-2 space-y-1.5 text-xs text-[#2B3050]">
                    {characteristics.map((ch, idx) => (
                      <li key={idx} className="flex items-center justify-between gap-2">
                        <span>• {ch}</span>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() =>
                              setCharacteristics((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[11px] text-[#5A6B7E] hover:text-red-600"
                          >
                            Quitar
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {isEditing && (
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      maxLength={200}
                      value={newChar}
                      onChange={(e) => setNewChar(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newChar.trim()) {
                          e.preventDefault();
                          setCharacteristics((prev) => [...prev, newChar.trim()]);
                          setNewChar("");
                        }
                      }}
                      placeholder="Ej. Seda mulberry 22 momme + caja de regalo"
                      className="h-9 flex-1 rounded-lg border border-[#DDD5C7] bg-[#FBF8F3] px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newChar.trim()) return;
                        setCharacteristics((prev) => [...prev, newChar.trim()]);
                        setNewChar("");
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#161A31] px-3 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#E9CD92]" />
                      <span>Añadir</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Measurements & Care */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-2xl border border-[#E6D9C2] bg-white p-4">
                  <label className="block text-xs font-semibold text-[#1F2340]">
                    Medidas y especificaciones
                  </label>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={measurements}
                      onChange={(e) => setMeasurements(e.target.value)}
                      placeholder="Dimensiones, peso, materiales o tallas incluidas…"
                      className="w-full rounded-lg border border-[#E6DFD3] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  ) : (
                    <p className="whitespace-pre-line text-xs text-[#5A6B7E]">
                      {measurements.trim() || "—"}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-2xl border border-[#E6D9C2] bg-white p-4">
                  <label className="block text-xs font-semibold text-[#1F2340]">Cuidados</label>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={careInstructions}
                      onChange={(e) => setCareInstructions(e.target.value)}
                      placeholder="Lavado a mano con agua fría, secar a la sombra…"
                      className="w-full rounded-lg border border-[#E6DFD3] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  ) : (
                    <p className="whitespace-pre-line text-xs text-[#5A6B7E]">
                      {careInstructions.trim() || "—"}
                    </p>
                  )}
                </div>
              </div>

              {/* Shipping/Returns & Why We Made It */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-2xl border border-[#E6D9C2] bg-white p-4">
                  <label className="block text-xs font-semibold text-[#1F2340]">
                    Envíos y devoluciones
                  </label>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={shippingReturnsPolicy}
                      onChange={(e) => setShippingReturnsPolicy(e.target.value)}
                      placeholder="Despacho en 2–4 días hábiles. Cambios y devoluciones dentro de 15 días…"
                      className="w-full rounded-lg border border-[#E6DFD3] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  ) : (
                    <p className="whitespace-pre-line text-xs text-[#5A6B7E]">
                      {shippingReturnsPolicy.trim() || "—"}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 rounded-2xl border border-[#E6D9C2] bg-white p-4">
                  <label className="block text-xs font-semibold text-[#1F2340]">
                    Por qué lo armamos así
                  </label>
                  {isEditing ? (
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={whyWeMadeIt}
                      onChange={(e) => setWhyWeMadeIt(e.target.value)}
                      placeholder="Historia del paquete y por qué combinamos estas piezas…"
                      className="w-full rounded-lg border border-[#E6DFD3] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                    />
                  ) : (
                    <p className="whitespace-pre-line text-xs text-[#5A6B7E]">
                      {whyWeMadeIt.trim() || "—"}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Destination URL */}
            {isEditing ? (
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#5A6B7E]">
                  Enlace de compra del paquete (opcional)
                </label>
                <input
                  type="url"
                  maxLength={1000}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  className="h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                />
              </div>
            ) : (
              <div className="pt-1">
                <span className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#161A31] px-6 text-sm font-semibold text-[#F6F1E9]">
                  Ver paquete completo
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Auto-SEO & Live Google Preview Card */}
      {isEditing && (
        <section className="space-y-4 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6528]">
                SEO automático · Google
              </p>
              <p className="text-xs text-[#5A6B7E]">
                Se completa solo con el nombre y la descripción del paquete; edítalo solo si quieres
                personalizar cómo aparece en Google.
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#5A6B7E]">
                  <span>Título SEO</span>
                  <span>{(seoTitle || `${titleEs || "Paquete"} | Galene`).length}/60</span>
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={titleEs ? `${titleEs} | Galene` : "Nombre del paquete | Galene"}
                  className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#5A6B7E]">
                  <span>Descripción SEO</span>
                  <span>{(seoDescription || descriptionEs).slice(0, 160).length}/160</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={320}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder={
                    descriptionEs
                      ? descriptionEs.slice(0, 160)
                      : "Resumen breve para buscadores…"
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                />
              </div>
            </div>

            {/* Live Google Search Snippet */}
            <div className="flex flex-col justify-center rounded-xl border border-[#E6E0D6] bg-white p-4">
              <p className="text-[11px] text-[#5A6B7E]">
                galenerituals.com › tienda › {slug || slugify(titleEs) || "paquete"}
              </p>
              <p className="mt-1 text-base font-medium leading-snug text-[#1A0DAB]">
                {(seoTitle.trim() || `${titleEs.trim() || "Paquete Galene"} | Galene`).slice(
                  0,
                  65
                )}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4D5156]">
                {(
                  seoDescription.trim() ||
                  descriptionEs.trim() ||
                  "Paquete curado por Galene para acompañar tus noches en calma."
                ).slice(0, 160)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Collapsible Advanced Settings (Slug, EN copy, Trigger Tags, History) */}
      {isEditing && (
        <div className="rounded-2xl border border-border bg-bg-subtle">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-semibold text-fg"
          >
            <span>Opciones avanzadas (enlace, inglés, etiquetas del diario e historial)</span>
            {advancedOpen ? (
              <ChevronUp className="h-4 w-4 text-fg-muted" />
            ) : (
              <ChevronDown className="h-4 w-4 text-fg-muted" />
            )}
          </button>

          {advancedOpen && (
            <div className="space-y-5 border-t border-border p-5 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block font-medium text-fg-muted">Enlace (slug)</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    className="h-9 w-full rounded-lg border border-border bg-bg px-3 font-mono text-xs text-fg"
                  />
                </div>
                <div className="flex items-end">
                  <label className="inline-flex items-center gap-2 text-xs text-fg">
                    <input
                      type="checkbox"
                      checked={claimsReviewed}
                      onChange={(e) => setClaimsReviewed(e.target.checked)}
                    />
                    <span>Afirmaciones de salud revisadas (solo contenido educativo)</span>
                  </label>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="block font-medium text-fg-muted">Título en inglés</label>
                  <input
                    type="text"
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="Opcional"
                    className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs text-fg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-medium text-fg-muted">Descripción en inglés</label>
                  <input
                    type="text"
                    value={descriptionEn}
                    onChange={(e) => setDescriptionEn(e.target.value)}
                    placeholder="Opcional"
                    className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs text-fg"
                  />
                </div>
              </div>

              {bundle && triggerTags.length > 0 && (
                <div className="space-y-2">
                  <p className="font-medium text-fg-muted">
                    Etiquetas del diario relacionadas (recomendaciones)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {triggerTags.map((t) => {
                      const active = (weights.get(t.slug) ?? 0) > 0;
                      return (
                        <button
                          key={t.slug}
                          type="button"
                          onClick={() => void handleTagWeight(t.slug, active ? 0 : 2)}
                          className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                            active
                              ? "bg-[#161A31] text-[#E9CD92]"
                              : "border border-border bg-bg text-fg-muted hover:text-fg"
                          }`}
                        >
                          {t.label_es || t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {bundle && (
                <div className="border-t border-border pt-4">
                  <AuditHistoryTab tableName="bundles" rowId={bundle.id} />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
