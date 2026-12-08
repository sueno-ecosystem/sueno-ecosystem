"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Layers,
  Link2,
  Package,
  Plus,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { formatMinorCurrency, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import type {
  StoreProductRow,
  StoreProductWithMeta,
} from "@/components/store-products/StoreProductsTable";

type PartnerProductRow = Database["public"]["Tables"]["products"]["Row"];
type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
export type BundleWithMeta = Database["public"]["Tables"]["bundles"]["Row"] & {
  itemCount: number;
};

const SOURCE_FILTERS = ["all", "galene", "partner", "bundle"] as const;
const STATUS_FILTERS = ["all", "draft", "active", "archived"] as const;

type UnifiedItem =
  | {
      kind: "galene";
      id: string;
      name: string;
      slug: string;
      status: string;
      normalizedStatus: "draft" | "active" | "archived";
      thumbKey: string | null;
      product: StoreProductWithMeta;
      galeneIndex: number;
    }
  | {
      kind: "partner";
      id: string;
      name: string;
      slug: string;
      status: string;
      normalizedStatus: "draft" | "active" | "archived";
      thumbKey: string | null;
      product: PartnerProductRow;
      partnerName: string;
    }
  | {
      kind: "bundle";
      id: string;
      name: string;
      slug: string;
      status: string;
      normalizedStatus: "draft" | "active" | "archived";
      thumbKey: string | null;
      bundle: BundleWithMeta;
    };

function formatGalenePriceSummary(prices: StoreProductWithMeta["activePrices"]): string {
  if (prices.length === 0) return "—";
  const byCurrency = new Map<string, { min: number; max: number }>();
  for (const pr of prices) {
    const cur = pr.currency.toLowerCase();
    const existing = byCurrency.get(cur);
    if (!existing) {
      byCurrency.set(cur, { min: pr.amount, max: pr.amount });
    } else {
      existing.min = Math.min(existing.min, pr.amount);
      existing.max = Math.max(existing.max, pr.amount);
    }
  }
  return Array.from(byCurrency.entries())
    .map(([cur, { min, max }]) =>
      min === max
        ? formatMinorCurrency(min, cur)
        : `Desde ${formatMinorCurrency(min, cur)}`
    )
    .join(" · ");
}

function renderStockBadges(product: StoreProductWithMeta) {
  const s = product.variantSummary;
  if (!s) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {s.backorderPending > 0 && (
        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
          {s.backorderPending} pendientes
        </span>
      )}
      {s.outOfStockCount > 0 && (
        <span className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-[10px] font-medium text-red-600 dark:text-red-400">
          {s.outOfStockCount === s.trackedCount && s.trackedCount > 0
            ? "Agotado"
            : `${s.outOfStockCount} agotada${s.outOfStockCount > 1 ? "s" : ""}`}
        </span>
      )}
      {s.lowStockCount > 0 && (
        <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
          Bajo stock
        </span>
      )}
    </span>
  );
}

export function UnifiedProductsTable({
  initialStoreProducts,
  initialPartnerProducts,
  initialBundles = [],
  partners,
  pillars,
  role,
  webBaseUrl,
  storeConfigured,
  livemode,
  openNewOnMount = false,
}: {
  initialStoreProducts: StoreProductWithMeta[];
  initialPartnerProducts: PartnerProductRow[];
  initialBundles?: BundleWithMeta[];
  partners: PartnerRow[];
  pillars: PillarRow[];
  role: AdminRole;
  webBaseUrl: string;
  storeConfigured: boolean;
  livemode: boolean;
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [storeProducts, setStoreProducts] = useState<StoreProductWithMeta[]>(initialStoreProducts);
  const [sourceFilter, setSourceFilter] = useState<(typeof SOURCE_FILTERS)[number]>("all");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create modal state: step "choose" -> "galene" | "partner"
  const [newOpen, setNewOpen] = useState(openNewOnMount && canEdit);
  const [createMode, setCreateMode] = useState<"choose" | "galene" | "partner">("choose");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Galene product form fields
  const [gName, setGName] = useState("");
  const [gSlug, setGSlug] = useState("");
  const [gSlugTouched, setGSlugTouched] = useState(false);
  const [gType, setGType] = useState<"access" | "physical">("access");
  const [gAccessMonths, setGAccessMonths] = useState("12");
  const [gStock, setGStock] = useState("");
  const [gCurrency, setGCurrency] = useState<"usd" | "cop">("usd");
  const [gAmountMajor, setGAmountMajor] = useState("");

  // Partner product form fields
  const [pName, setPName] = useState("");
  const [pPartnerId, setPPartnerId] = useState(partners[0]?.id ?? "");
  const [pPillar, setPPillar] = useState(pillars[0]?.slug ?? "environment");

  const partnerMap = useMemo(() => new Map(partners.map((p) => [p.id, p.name])), [partners]);

  const unified = useMemo<UnifiedItem[]>(() => {
    const galeneItems: UnifiedItem[] = storeProducts.map((p, idx) => ({
      kind: "galene",
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      normalizedStatus:
        p.status === "active" ? "active" : p.status === "archived" ? "archived" : "draft",
      thumbKey: p.primaryImageKey,
      product: p,
      galeneIndex: idx,
    }));

    const partnerItems: UnifiedItem[] = initialPartnerProducts.map((p) => ({
      kind: "partner",
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      normalizedStatus:
        p.status === "published" ? "active" : p.status === "archived" ? "archived" : "draft",
      thumbKey: p.image_key,
      product: p,
      partnerName: partnerMap.get(p.partner_id) ?? "Partner",
    }));

    const bundleItems: UnifiedItem[] = initialBundles.map((b) => ({
      kind: "bundle",
      id: b.id,
      name: b.title_es || b.title,
      slug: b.slug,
      status: b.status,
      normalizedStatus:
        b.status === "published" ? "active" : b.status === "archived" ? "archived" : "draft",
      thumbKey: b.hero_image_key,
      bundle: b,
    }));

    return [...galeneItems, ...partnerItems, ...bundleItems];
  }, [storeProducts, initialPartnerProducts, initialBundles, partnerMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unified.filter((item) => {
      if (sourceFilter !== "all" && item.kind !== sourceFilter) return false;
      if (statusFilter !== "all" && item.normalizedStatus !== statusFilter) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [unified, sourceFilter, statusFilter, search]);

  const canReorderGalene =
    canEdit && storeConfigured && statusFilter === "all" && search.trim() === "" && sourceFilter !== "partner";

  function openNewModal() {
    setCreateMode("choose");
    setCreateError(null);
    setNewOpen(true);
  }

  async function handleCreateGalene(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !gName.trim()) return;
    setCreating(true);
    setCreateError(null);

    try {
      const slug = (gSlugTouched ? gSlug : slugify(gName)).trim();
      if (!slug) throw new Error("Slug is required.");

      let initial_price: { amount: number; currency: "usd" | "cop"; interval: null } | undefined;
      if (isOwner && gAmountMajor.trim() !== "") {
        const parsed = Number(gAmountMajor.replace(/,/g, ""));
        if (!Number.isFinite(parsed) || parsed <= 0) {
          throw new Error("Enter a valid positive price.");
        }
        initial_price = {
          amount: Math.round(parsed * 100),
          currency: gCurrency,
          interval: null,
        };
      }

      const payload: Record<string, unknown> = {
        name: gName.trim(),
        slug,
        type: gType,
        ...(gType === "access"
          ? { access_months: Math.max(1, parseInt(gAccessMonths, 10) || 12) }
          : {
              requires_shipping: true,
              stock: gStock.trim() === "" ? null : Math.max(0, parseInt(gStock, 10) || 0),
            }),
        ...(initial_price ? { initial_price } : {}),
      };

      const res = await fetch("/api/store-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { product?: StoreProductRow; error?: string };
      if (!res.ok || !data.product) {
        throw new Error(data.error ?? "Failed to create product.");
      }

      setNewOpen(false);
      router.push(`/products/${data.product.id}`);
      router.refresh();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create product.");
      setCreating(false);
    }
  }

  async function handleCreatePartner(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !pName.trim() || !pPartnerId) return;
    setCreating(true);
    setCreateError(null);

    try {
      const supabase = createClient();
      const baseSlug = slugify(pName) || "product";
      const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase
        .from("products")
        .insert({
          name: pName.trim(),
          slug,
          partner_id: pPartnerId,
          pillar: pPillar || null,
        })
        .select("id")
        .single();

      if (error) throw error;
      setNewOpen(false);
      router.push(`/partner-products/${data.id}`);
      router.refresh();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create partner product.");
      setCreating(false);
    }
  }

  async function toggleArchiveGalene(product: StoreProductWithMeta) {
    if (!canEdit || !storeConfigured) return;
    const nextStatus = product.status === "archived" ? "draft" : "archived";
    setBusyId(product.id);
    setToast(null);
    try {
      const res = await fetch(`/api/store-products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { product?: StoreProductRow; error?: string };
      if (!res.ok || !data.product) throw new Error(data.error ?? "Failed to update status.");

      setStoreProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: data.product!.status } : p))
      );
      setToast(
        nextStatus === "archived"
          ? `Archived "${product.name}" (synced to Stripe).`
          : `Restored "${product.name}" to draft.`
      );
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update status.");
    } finally {
      setBusyId(null);
    }
  }

  async function moveGalene(index: number, direction: -1 | 1) {
    if (!canReorderGalene) return;
    const target = index + direction;
    if (target < 0 || target >= storeProducts.length) return;

    const next = [...storeProducts];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setStoreProducts(next);

    try {
      const res = await fetch("/api/store-products/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: next.map((p) => p.id) }),
      });
      if (!res.ok) {
        setStoreProducts(storeProducts);
        setToast("Failed to save new order.");
      }
    } catch {
      setStoreProducts(storeProducts);
      setToast("Failed to save new order.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Productos</h1>
          <p className="text-sm text-fg-muted">
            Piezas de Galene Atelier y productos seleccionados en la tienda.
          </p>
        </div>

        {canEdit && (
          <Link
            href="/products/new"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo producto</span>
          </Link>
        )}
      </div>

      {!storeConfigured && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-400">
          La tienda aún no está conectada para cobros en este entorno.
        </div>
      )}

      {toast && (
        <div className="rounded-md border border-border bg-bg-subtle px-4 py-2 text-xs text-fg">
          {toast}
        </div>
      )}

      {/* Mobile filters: single row of dropdowns + full-width search */}
      <div className="space-y-2 md:hidden">
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by source"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as (typeof SOURCE_FILTERS)[number])}
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg"
          >
            <option value="all">Todos los tipos</option>
            <option value="galene">Galene Atelier</option>
            <option value="partner">La Selección</option>
            <option value="bundle">Paquetes</option>
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_FILTERS)[number])}
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active / Published</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug…"
          className="h-11 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
        />
      </div>

      {/* Desktop filters */}
      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            {SOURCE_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSourceFilter(f)}
                className={`h-8 rounded-md border px-2.5 text-xs capitalize transition-colors ${
                  sourceFilter === f
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {f === "all"
                  ? "Todos"
                  : f === "galene"
                    ? "Galene Atelier"
                    : f === "partner"
                      ? "La Selección"
                      : "Paquetes"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`h-8 rounded-md border px-2.5 text-xs transition-colors ${
                  statusFilter === s
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {s === "all"
                  ? "Todos"
                  : s === "active"
                    ? "Activos"
                    : s === "draft"
                      ? "Borradores"
                      : "Archivados"}
              </button>
            ))}
          </div>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto…"
          className="h-8 w-56 rounded-md border border-border bg-bg px-2.5 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
        />
      </div>

      {/* Visual Galene Square Product Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg px-4 py-12 text-center text-sm text-fg-muted">
          No hay productos que coincidan con estos filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const thumb = publicMediaUrl(item.thumbKey);
            const href =
              item.kind === "galene"
                ? `/products/${item.id}`
                : item.kind === "partner"
                  ? `/partner-products/${item.id}`
                  : `/bundles/${item.id}`;
            const previewHref = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${item.slug}`;
            const priceText =
              item.kind === "galene"
                ? formatGalenePriceSummary(item.product.activePrices)
                : item.kind === "partner"
                  ? item.product.price_cents !== null
                    ? formatMinorCurrency(item.product.price_cents, item.product.currency)
                    : "—"
                  : item.bundle.price_cents !== null
                    ? formatMinorCurrency(item.bundle.price_cents, "usd")
                    : "—";
            const detailText =
              item.kind === "galene"
                ? item.product.variantSummary && item.product.variantSummary.activeCount > 0
                  ? item.product.type === "physical"
                    ? item.product.variantSummary.trackedCount === 0
                      ? `${item.product.variantSummary.activeCount} opciones`
                      : `${item.product.variantSummary.activeCount} opciones · ${item.product.variantSummary.totalStock} en stock`
                    : item.product.type === "access"
                      ? `Acceso · ${item.product.access_months ?? "—"} meses`
                      : "Suscripción"
                  : item.product.type === "physical"
                    ? item.product.stock === null
                      ? "Producto físico"
                      : `${item.product.stock} en stock`
                    : item.product.type === "access"
                      ? `Acceso · ${item.product.access_months ?? "—"} meses`
                      : "Suscripción"
                : item.kind === "partner"
                  ? item.partnerName
                  : `${item.bundle.itemCount} ${
                      item.bundle.itemCount === 1 ? "producto incluido" : "productos incluidos"
                    }`;

            return (
              <div
                key={`${item.kind}-${item.id}`}
                onClick={() => router.push(href)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] text-[#1F2340] shadow-xs transition hover:-translate-y-0.5 hover:border-[#B8893E] hover:shadow-md"
              >
                {/* Square Photo */}
                <div className="relative aspect-square w-full overflow-hidden bg-[#F3EBDD]">
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={thumb}
                      alt={item.name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      {item.kind === "bundle" ? (
                        <Layers className="h-8 w-8 text-[#B8893E]/60" />
                      ) : (
                        <Package className="h-8 w-8 text-[#B8893E]/50" />
                      )}
                      <p className="mt-2 font-serif text-lg text-[#1F2340]/70">{item.name}</p>
                    </div>
                  )}

                  {/* Top badges */}
                  <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs ${
                        item.kind === "galene"
                          ? "bg-[#161A31]/85 text-[#E9CD92]"
                          : item.kind === "bundle"
                            ? "bg-[#B8893E]/90 text-[#161A31]"
                            : "bg-white/90 text-[#1F2340]"
                      }`}
                    >
                      {item.kind === "galene"
                        ? "Galene Atelier"
                        : item.kind === "bundle"
                          ? "Paquete"
                          : "La Selección"}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <p className="line-clamp-2 font-serif text-xl leading-snug text-[#1F2340]">
                      {item.name}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6B7E]">
                      <span className="font-mono font-semibold text-[#1F2340]">{priceText}</span>
                      <span>·</span>
                      <span>{detailText}</span>
                    </div>
                    {item.kind === "galene" && (
                      <div className="pt-1">{renderStockBadges(item.product)}</div>
                    )}
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 border-t border-[#E6D9C2]/80 pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[11px] font-medium text-[#6B5430] group-hover:underline">
                      Editar producto →
                    </span>
                    <div className="inline-flex items-center gap-1">
                      {item.kind === "galene" && canReorderGalene && (
                        <>
                          <button
                            type="button"
                            disabled={item.galeneIndex === 0}
                            onClick={() => void moveGalene(item.galeneIndex, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded border border-[#E6D9C2] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                            title="Subir orden"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={item.galeneIndex === storeProducts.length - 1}
                            onClick={() => void moveGalene(item.galeneIndex, 1)}
                            className="flex h-7 w-7 items-center justify-center rounded border border-[#E6D9C2] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                            title="Bajar orden"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {item.normalizedStatus === "active" && (
                        <a
                          href={previewHref}
                          target="_blank"
                          rel="noreferrer"
                          className="flex h-7 w-7 items-center justify-center rounded border border-[#E6D9C2] bg-white text-[#5A6B7E] hover:text-[#1F2340]"
                          title="Ver en la tienda"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {item.kind === "galene" && canEdit && (
                        <button
                          type="button"
                          disabled={busyId === item.id || !storeConfigured}
                          onClick={() => void toggleArchiveGalene(item.product)}
                          className="flex h-7 w-7 items-center justify-center rounded border border-[#E6D9C2] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-40"
                          title={item.status === "archived" ? "Restaurar a borrador" : "Archivar"}
                        >
                          {item.status === "archived" ? (
                            <ArchiveRestore className="h-3.5 w-3.5" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {canEdit && (
        <div className="admin-mobile-bar">
          <Link
            href="/products/new"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo producto</span>
          </Link>
        </div>
      )}

      {newOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:px-4"
          onClick={() => setNewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-bg p-5 shadow-xl md:max-w-lg md:rounded-lg md:p-6"
          >
            {createMode === "choose" && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-fg">New product</h2>
                  <p className="mt-1 text-xs text-fg-muted">
                    Choose whether this product is sold directly by Galene or links to a partner.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={!storeConfigured}
                    onClick={() => setCreateMode("galene")}
                    className="flex flex-col items-start gap-2 rounded-lg border border-border bg-bg-subtle p-4 text-left hover:border-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Package className="h-5 w-5 text-fg" />
                    <div>
                      <p className="text-sm font-semibold text-fg">Sold by Galene</p>
                      <p className="mt-0.5 text-xs text-fg-muted">
                        Direct checkout synced with Stripe (access passes &amp; physical goods).
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={partners.length === 0}
                    onClick={() => setCreateMode("partner")}
                    className="flex flex-col items-start gap-2 rounded-lg border border-border bg-bg-subtle p-4 text-left hover:border-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Link2 className="h-5 w-5 text-fg" />
                    <div>
                      <p className="text-sm font-semibold text-fg">Partner product (link)</p>
                      <p className="mt-0.5 text-xs text-fg-muted">
                        Curated La Selección item linking out to a partner store.
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex justify-end border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => setNewOpen(false)}
                    className="h-9 rounded-md border border-border px-4 text-xs font-medium text-fg hover:bg-bg-muted"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {createMode === "galene" && (
              <form onSubmit={handleCreateGalene}>
                <h2 className="text-base font-semibold text-fg">New Galene product</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Creates a draft in Supabase and a matching Stripe Product (inactive until published).
                </p>

                <div className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-fg">Name</label>
                      <input
                        autoFocus
                        required
                        maxLength={200}
                        value={gName}
                        onChange={(e) => {
                          setGName(e.target.value);
                          if (!gSlugTouched) setGSlug(slugify(e.target.value));
                        }}
                        placeholder="Galene Founding Pass"
                        className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-fg">Slug</label>
                      <input
                        required
                        maxLength={120}
                        value={gSlug}
                        onChange={(e) => {
                          setGSlugTouched(true);
                          setGSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                        }}
                        placeholder="founding-pass"
                        className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-fg">Type</label>
                      <select
                        value={gType}
                        onChange={(e) => setGType(e.target.value as "access" | "physical")}
                        className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                      >
                        <option value="access">Access pass (one-time)</option>
                        <option value="physical">Physical product</option>
                        <option value="subscription" disabled>
                          Subscription (coming soon)
                        </option>
                      </select>
                    </div>

                    {gType === "access" ? (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-fg">Access months</label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={gAccessMonths}
                          onChange={(e) => setGAccessMonths(e.target.value)}
                          className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-fg">
                          Initial stock (blank = unlimited)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={gStock}
                          onChange={(e) => setGStock(e.target.value)}
                          placeholder="e.g. 50"
                          className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                        />
                      </div>
                    )}
                  </div>

                  {isOwner ? (
                    <div className="rounded-md border border-border bg-bg-subtle p-3.5">
                      <p className="text-xs font-medium text-fg">
                        Initial price (optional, owner-only)
                      </p>
                      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                        <select
                          value={gCurrency}
                          onChange={(e) => setGCurrency(e.target.value as "usd" | "cop")}
                          className="h-9 rounded-md border border-border bg-bg px-2.5 text-xs uppercase text-fg"
                        >
                          <option value="usd">USD</option>
                          <option value="cop">COP</option>
                        </select>
                        <input
                          type="number"
                          step={gCurrency === "cop" ? "1" : "0.01"}
                          min={gCurrency === "cop" ? "1" : "0.50"}
                          value={gAmountMajor}
                          onChange={(e) => setGAmountMajor(e.target.value)}
                          placeholder={gCurrency === "cop" ? "120000" : "29.00"}
                          className="h-9 rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-fg-muted">
                      An owner will set pricing before this product can be published.
                    </p>
                  )}

                  {createError && <p className="text-xs text-red-500">{createError}</p>}
                </div>

                <div className="mt-6 flex justify-between border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateMode("choose")}
                    className="h-9 rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
                  >
                    Back
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewOpen(false)}
                      className="h-9 rounded-md border border-border px-4 text-xs font-medium text-fg hover:bg-bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {creating ? "Creating…" : "Create draft"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {createMode === "partner" && (
              <form onSubmit={handleCreatePartner}>
                <h2 className="text-base font-semibold text-fg">New partner product</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Creates a draft affiliate item linked to a partner.
                </p>

                <div className="mt-5 space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-fg">Product name</label>
                    <input
                      autoFocus
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      placeholder="Silk Sleep Mask"
                      className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-fg">Partner</label>
                      <select
                        value={pPartnerId}
                        onChange={(e) => setPPartnerId(e.target.value)}
                        required
                        className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                      >
                        {partners.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-fg">Pillar</label>
                      <select
                        value={pPillar}
                        onChange={(e) => setPPillar(e.target.value)}
                        className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                      >
                        {pillars.map((pl) => (
                          <option key={pl.slug} value={pl.slug}>
                            {pl.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {createError && <p className="text-xs text-red-500">{createError}</p>}
                </div>

                <div className="mt-6 flex justify-between border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => setCreateMode("choose")}
                    className="h-9 rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
                  >
                    Back
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewOpen(false)}
                      className="h-9 rounded-md border border-border px-4 text-xs font-medium text-fg hover:bg-bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
                    >
                      {creating ? "Creating…" : "Create draft"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
