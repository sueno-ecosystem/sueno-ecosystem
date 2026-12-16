"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  Eye,
  Link2,
  Monitor,
  Pencil,
  Save,
  Send,
  Smartphone,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { updateProductAction } from "@/app/actions/admin";
import { formatMinorCurrency, publicMediaUrl, slugify } from "@/lib/format";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MediaUploadField } from "@/components/MediaUploadField";
import { StatusBadge } from "@/components/StatusBadge";

type ProductRow = Database["public"]["Tables"]["products"]["Row"];
type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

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

export function ProductEditor({
  initialProduct,
  partners,
  pillars,
  role,
}: {
  initialProduct: ProductRow | null;
  partners: PartnerRow[];
  pillars: PillarRow[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";

  const [product, setProduct] = useState<ProductRow | null>(initialProduct);
  const [uploadEntityId] = useState(() => initialProduct?.id ?? crypto.randomUUID());

  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [cleanPreview, setCleanPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Spanish-first fields
  const [nameEs, setNameEs] = useState(initialProduct?.name_es || initialProduct?.name || "");
  const [descEs, setDescEs] = useState(
    initialProduct?.description_es || initialProduct?.description || ""
  );
  const [partnerId, setPartnerId] = useState(
    initialProduct?.partner_id || partners[0]?.id || ""
  );
  const [pillar, setPillar] = useState(initialProduct?.pillar || pillars[0]?.slug || "");
  const [priceMajor, setPriceMajor] = useState(
    initialProduct?.price_cents !== null && initialProduct?.price_cents !== undefined
      ? (initialProduct.price_cents / 100).toFixed(2)
      : ""
  );
  const [url, setUrl] = useState(initialProduct?.url ?? "");
  const [imageKey, setImageKey] = useState<string | null>(initialProduct?.image_key ?? null);
  const [claimsReviewed, setClaimsReviewed] = useState(initialProduct?.claims_reviewed ?? true);

  // Advanced fields
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialProduct?.slug));
  const [nameEn, setNameEn] = useState(initialProduct?.name ?? "");
  const [descEn, setDescEn] = useState(initialProduct?.description ?? "");

  const partnerName =
    partners.find((p) => p.id === partnerId)?.name ?? "Marca aliada";
  const pillarLabel =
    pillars.find((pl) => pl.slug === pillar)?.title_es ||
    pillars.find((pl) => pl.slug === pillar)?.title ||
    "";
  const imageUrl = publicMediaUrl(imageKey);
  const effectiveSlug = (slugTouched ? slug : slugify(nameEs)).trim() || "producto-aliado";
  const isLive = product?.status === "published";

  async function saveWithStatus(targetStatus: "draft" | "published" | "archived") {
    if (!canEdit) return;
    if (!nameEs.trim()) {
      setErrorMsg("Escribe un nombre para el producto.");
      return;
    }
    if (!partnerId) {
      setErrorMsg("Selecciona una marca aliada.");
      return;
    }
    if (targetStatus === "published") {
      if (!url.trim()) {
        setErrorMsg("Agrega el enlace externo a la tienda del aliado antes de publicar.");
        return;
      }
      if (!imageKey) {
        setErrorMsg("Sube una foto del producto antes de publicar.");
        return;
      }
    }

    setSaving(true);
    setToast(null);
    setErrorMsg(null);

    const parsedPrice = priceMajor.trim() ? Number(priceMajor.replace(/,/g, "")) : null;
    const priceCents =
      parsedPrice !== null && Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? Math.round(parsedPrice * 100)
        : null;

    const cleanNameEs = nameEs.trim();
    const cleanDescEs = descEs.trim() || null;
    const cleanNameEn = nameEn.trim() && nameEn !== product?.name_es ? nameEn.trim() : cleanNameEs;
    const cleanDescEn =
      descEn.trim() && descEn !== product?.description_es ? descEn.trim() : cleanDescEs;

    if (!product) {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("products")
        .insert({
          id: uploadEntityId,
          name: cleanNameEn,
          name_es: cleanNameEs,
          slug: effectiveSlug,
          description: cleanDescEn,
          description_es: cleanDescEs,
          partner_id: partnerId,
          pillar: pillar || null,
          price_cents: priceCents,
          url: url.trim() || null,
          image_key: imageKey,
          claims_reviewed: claimsReviewed,
          status: targetStatus === "archived" ? "draft" : targetStatus,
        })
        .select("*")
        .single();

      setSaving(false);
      if (error || !data) {
        setErrorMsg(error?.message ?? "No se pudo crear el producto aliado.");
        return;
      }
      setProduct(data);
      setSlug(data.slug);
      setSlugTouched(true);
      setToast(
        targetStatus === "published" ? "Producto publicado en La Selección." : "Borrador guardado."
      );
      router.replace(`/partner-products/${data.id}`);
      router.refresh();
      return;
    }

    const res = await updateProductAction(product.id, {
      name: cleanNameEn,
      name_es: cleanNameEs,
      slug: effectiveSlug,
      description: cleanDescEn,
      description_es: cleanDescEs,
      partner_id: partnerId,
      pillar: pillar || null,
      price_cents: priceCents,
      url: url.trim() || null,
      image_key: imageKey,
      claims_reviewed: claimsReviewed,
      status: targetStatus,
    });
    setSaving(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo guardar el producto.");
      return;
    }
    setProduct(res.data);
    setToast(
      targetStatus === "published"
        ? "Producto publicado en La Selección."
        : targetStatus === "archived"
          ? "Producto archivado."
          : "Borrador guardado."
    );
    router.refresh();
  }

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
            <span className="rounded border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg-muted">
              Nuevo · La Selección
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                disabled={saving}
                onClick={() => void saveWithStatus("draft")}
                className="hidden min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50 md:inline-flex"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Guardar borrador</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveWithStatus("published")}
                className="hidden min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50 md:inline-flex"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isLive ? "Guardar cambios" : "Publicar en tienda"}</span>
              </button>
            </>
          )}
        </div>
      </div>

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

      {/* LIVE GALENE LA SELECCIÓN PRODUCT CANVAS */}
      <div className="flex justify-center">
        <div
          className={`@container w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] shadow-lg transition-all ${
            viewport === "mobile" ? "max-w-[390px]" : "max-w-[960px]"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FBF8F3] px-5 py-3">
            <span className="text-[11px] font-semibold tracking-[0.26em] text-[#1F2340]">
              GALENE · LA SELECCIÓN
            </span>
            <span className="text-[11px] text-[#5A6B7E]">
              {cleanPreview ? "Vista limpia · " : "Editando aliado en vivo · "}
              {viewport === "mobile" ? "Móvil" : "Escritorio"}
            </span>
          </div>

          <div className="grid gap-8 p-5 sm:p-8 @md:grid-cols-[1.05fr_1fr]">
            {/* Left: Photo */}
            <div className="min-w-0 space-y-3">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
                {imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={imageUrl}
                    alt={nameEs || "Producto aliado"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[#8E96A4]">
                    Sube la foto del producto aliado abajo
                  </div>
                )}
              </div>

              {!cleanPreview && canEdit && (
                <div className="rounded-xl border border-dashed border-[#D8CBB8] bg-white/80 p-3">
                  <MediaUploadField
                    kind="product"
                    entityId={uploadEntityId}
                    accept="image/*"
                    label={imageKey ? "Cambiar foto" : "Subir foto del producto"}
                    hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
                    currentKey={imageKey}
                    disabled={!canEdit}
                    onUploaded={async (res) => {
                      setImageKey(res.key);
                      if (product) {
                        await updateProductAction(product.id, { image_key: res.key });
                        setToast("Foto actualizada.");
                      }
                    }}
                  />
                </div>
              )}
            </div>

            {/* Right: Copy, Partner, Price & External Link */}
            <div className="min-w-0 space-y-5">
              {/* Brand & Topic pills */}
              <div className="flex flex-wrap items-center gap-2">
                {cleanPreview ? (
                  <>
                    <span className="rounded-full bg-[#EFE7D9] px-3 py-1 text-[11px] font-medium text-[#6B5430]">
                      La Selección · {partnerName}
                    </span>
                    {pillarLabel && (
                      <span className="rounded-full border border-[#E6E0D6] px-2.5 py-0.5 text-[11px] text-[#5A6B7E]">
                        {pillarLabel}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <select
                      aria-label="Marca aliada"
                      value={partnerId}
                      onChange={(e) => setPartnerId(e.target.value)}
                      disabled={!canEdit}
                      className="rounded-full bg-[#EFE7D9] px-3 py-1 text-xs font-medium text-[#6B5430] focus:outline-none focus:ring-2 focus:ring-[#B8893E]"
                    >
                      {partners.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          Aliado: {pt.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Tema"
                      value={pillar}
                      onChange={(e) => setPillar(e.target.value)}
                      disabled={!canEdit}
                      className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1 text-xs text-[#5A6B7E] focus:outline-none focus:ring-2 focus:ring-[#B8893E]"
                    >
                      <option value="">Sin tema</option>
                      {pillars.map((pl) => (
                        <option key={pl.slug} value={pl.slug}>
                          {pl.title_es || pl.title}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              {/* Title */}
              {cleanPreview ? (
                <h1 className="break-words font-serif text-3xl leading-[1.08] text-[#1F2340] @md:text-4xl">
                  {nameEs || "Sin nombre"}
                </h1>
              ) : (
                <AutoTextarea
                  disabled={!canEdit}
                  maxLength={200}
                  value={nameEs}
                  onChange={setNameEs}
                  placeholder="Nombre del producto aliado…"
                  className="w-full break-words font-serif text-3xl leading-[1.08] text-[#1F2340] placeholder:text-[#B8B2A6] @md:text-4xl"
                />
              )}

              {/* Reference Price */}
              {cleanPreview ? (
                priceMajor.trim() ? (
                  <p className="font-mono text-lg font-semibold text-[#1F2340]">
                    {formatMinorCurrency(
                      Math.round(Number(priceMajor) * 100) || 0,
                      product?.currency || "usd"
                    )}
                  </p>
                ) : null
              ) : (
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#E6D9C2] bg-white px-3 py-2">
                  <span className="text-xs font-semibold text-[#6B5430]">Precio ref. USD $</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={priceMajor}
                    onChange={(e) => setPriceMajor(e.target.value)}
                    disabled={!canEdit}
                    placeholder="49.00"
                    className="w-24 bg-transparent font-mono text-base font-semibold text-[#1F2340] focus:outline-none"
                  />
                </div>
              )}

              {/* Description */}
              {cleanPreview ? (
                descEs.trim() ? (
                  <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-[#5A6B7E]">
                    {descEs}
                  </p>
                ) : null
              ) : (
                <AutoTextarea
                  disabled={!canEdit}
                  maxLength={2000}
                  value={descEs}
                  onChange={setDescEs}
                  placeholder="Por qué Galene recomienda este producto aliado…"
                  className="w-full break-words text-[15px] leading-relaxed text-[#5A6B7E] placeholder:text-[#9CA3AF]"
                />
              )}

              {/* External Partner Link & Live CTA */}
              <div className="space-y-2.5 pt-1">
                <div className="flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#1F2340] px-6 text-sm font-medium text-[#FBF8F3] opacity-90">
                  <span>Ver en {partnerName}</span>
                  <ExternalLink className="h-4 w-4" />
                </div>

                {!cleanPreview && canEdit && (
                  <div className="space-y-2 rounded-xl border border-[#E6D9C2] bg-white p-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B5430]">
                      <Link2 className="h-3.5 w-3.5 text-[#B8893E]" />
                      <span>Enlace externo a la tienda del aliado</span>
                    </label>
                    <input
                      type="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://marca-aliada.com/producto…"
                      className="h-9 w-full rounded-md border border-[#E6E0D6] bg-[#FBF8F3] px-3 font-mono text-xs text-[#1F2340]"
                    />
                    <label className="flex items-center gap-2 pt-1 text-xs text-[#2B3050]">
                      <input
                        type="checkbox"
                        checked={claimsReviewed}
                        onChange={(e) => setClaimsReviewed(e.target.checked)}
                      />
                      <span>Promesas revisadas (sin afirmaciones médicas exageradas)</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Section */}
      <div className="mx-auto max-w-[960px]">
        <AdvancedSection
          title="Opciones avanzadas"
          description="Enlace (slug), versión en inglés, historial y archivar."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg">Enlace (slug)</label>
              <input
                value={slugTouched ? slug : slugify(nameEs)}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg">Name (EN)</label>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                disabled={!canEdit}
                className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-medium text-fg">Description (EN)</label>
              <textarea
                rows={2}
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
                disabled={!canEdit}
                className="w-full rounded-md border border-border bg-bg px-3 py-2 text-xs text-fg"
              />
            </div>
          </div>

          {product && (
            <>
              <div className="border-t border-border pt-3">
                <AuditHistoryTab tableName="products" rowId={product.id} />
              </div>
              {canEdit && product.status !== "archived" && (
                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setArchiveOpen(true)}
                    className="min-h-[36px] rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
                  >
                    Archivar producto
                  </button>
                </div>
              )}
            </>
          )}
        </AdvancedSection>
      </div>

      {/* Mobile sticky bar */}
      {canEdit && (
        <div className="admin-mobile-bar flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveWithStatus("draft")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Borrador</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveWithStatus("published")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isLive ? "Guardar" : "Publicar"}</span>
          </button>
        </div>
      )}

      <ConfirmDialog
        open={archiveOpen}
        title="¿Archivar este producto?"
        description="Dejará de aparecer en la tienda. Puedes volver a publicarlo después."
        confirmLabel="Archivar"
        loading={saving}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={async () => {
          setArchiveOpen(false);
          await saveWithStatus("archived");
        }}
      />
    </div>
  );
}
