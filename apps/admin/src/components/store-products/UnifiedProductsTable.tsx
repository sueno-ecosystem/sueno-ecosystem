"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ExternalLink,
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

const SOURCE_FILTERS = ["all", "galene", "partner"] as const;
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

    return [...galeneItems, ...partnerItems];
  }, [storeProducts, initialPartnerProducts, partnerMap]);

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
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight">Products</h1>
            {storeConfigured && (
              <span
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                  livemode
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                }`}
              >
                {livemode ? "Stripe Live" : "Stripe Sandbox"}
              </span>
            )}
          </div>
          <p className="text-sm text-fg-muted">
            Direct Galene store products (Stripe) and curated partner links (La Selección).
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New product</span>
          </button>
        )}
      </div>

      {!storeConfigured && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-400">
          Galene Stripe store management is not configured in this environment. Set{" "}
          <code>STRIPE_SECRET_KEY</code> (<code>rk_*</code>) and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> to create or sync Galene products. Partner
          products remain editable.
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
            <option value="all">All types</option>
            <option value="galene">Galene</option>
            <option value="partner">Partner</option>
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
                {f === "all" ? "All types" : f === "galene" ? "Galene" : "Partner"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`h-8 rounded-md border px-2.5 text-xs capitalize transition-colors ${
                  statusFilter === s
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {s === "active" ? "Active / Published" : s}
              </button>
            ))}
          </div>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug…"
          className="h-8 w-56 rounded-md border border-border bg-bg px-2.5 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
        />
      </div>

      {/* Mobile Cards (< 768px) */}
      <div className="space-y-2.5 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg px-4 py-10 text-center text-sm text-fg-muted">
            No products match the current filters.
          </div>
        ) : (
          filtered.map((item) => {
            const thumb = publicMediaUrl(item.thumbKey);
            const href =
              item.kind === "galene"
                ? `/products/${item.id}`
                : `/partner-products/${item.id}`;
            const priceText =
              item.kind === "galene"
                ? formatGalenePriceSummary(item.product.activePrices)
                : item.product.price_cents !== null
                  ? formatMinorCurrency(item.product.price_cents, item.product.currency)
                  : "—";
            const detailText =
              item.kind === "galene"
                ? item.product.variantSummary && item.product.variantSummary.activeCount > 0
                  ? item.product.type === "physical"
                    ? item.product.variantSummary.trackedCount === 0
                      ? `${item.product.variantSummary.activeCount} var · Unlimited`
                      : `${item.product.variantSummary.activeCount} var · ${item.product.variantSummary.totalStock} in stock`
                    : item.product.type === "access"
                      ? `Access · ${item.product.access_months ?? "—"} mo`
                      : "Subscription"
                  : item.product.type === "physical"
                    ? item.product.stock === null
                      ? "Physical · Unlimited"
                      : `Physical · ${item.product.stock} in stock`
                    : item.product.type === "access"
                      ? `Access · ${item.product.access_months ?? "—"} mo`
                      : "Subscription"
                : item.partnerName;

            return (
              <div
                key={`card-${item.kind}-${item.id}`}
                onClick={() => router.push(href)}
                className="cursor-pointer rounded-lg border border-border bg-bg p-3.5 active:bg-bg-subtle"
              >
                <div className="flex items-start gap-3">
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={thumb}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 rounded-md border border-border object-cover"
                    />
                  ) : (
                    <div className="h-12 w-12 shrink-0 rounded-md border border-border bg-bg-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-medium text-fg">{item.name}</p>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="truncate font-mono text-[11px] text-fg-muted">/{item.slug}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs">
                  <span className="rounded border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg">
                    {item.kind === "galene" ? "Galene" : "Partner"}
                  </span>
                  <span className="font-mono text-fg">{priceText}</span>
                  <span className="text-fg-muted">{detailText}</span>
                  {item.kind === "galene" && renderStockBadges(item.product)}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">Source</th>
              <th className="px-4 py-2.5 font-medium">Price</th>
              <th className="px-4 py-2.5 font-medium">Details</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-fg-muted">
                  No products match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const thumb = publicMediaUrl(item.thumbKey);
                const href =
                  item.kind === "galene"
                    ? `/products/${item.id}`
                    : `/partner-products/${item.id}`;
                const previewHref = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${item.slug}`;

                return (
                  <tr
                    key={`${item.kind}-${item.id}`}
                    onClick={() => router.push(href)}
                    className="cursor-pointer hover:bg-bg-subtle"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {thumb ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={thumb}
                            alt={item.name}
                            className="h-9 w-9 shrink-0 rounded border border-border object-cover"
                          />
                        ) : (
                          <div className="h-9 w-9 shrink-0 rounded border border-border bg-bg-muted" />
                        )}
                        <div>
                          <p className="font-medium text-fg">{item.name}</p>
                          <p className="font-mono text-[11px] text-fg-muted">/{item.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {item.kind === "galene" ? (
                        <span className="inline-flex items-center rounded border border-accent/40 bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-fg">
                          Galene
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg-muted">
                          Partner
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-fg">
                      {item.kind === "galene"
                        ? formatGalenePriceSummary(item.product.activePrices)
                        : item.product.price_cents !== null
                          ? formatMinorCurrency(item.product.price_cents, item.product.currency)
                          : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>
                          {item.kind === "galene"
                            ? item.product.variantSummary &&
                              item.product.variantSummary.activeCount > 0
                              ? item.product.type === "physical"
                                ? item.product.variantSummary.trackedCount === 0
                                  ? `${item.product.variantSummary.activeCount} var · Unlimited`
                                  : `${item.product.variantSummary.activeCount} var · ${item.product.variantSummary.totalStock} in stock`
                                : item.product.type === "access"
                                  ? `Access · ${item.product.access_months ?? "—"} mo`
                                  : "Subscription"
                              : item.product.type === "physical"
                                ? item.product.stock === null
                                  ? "Physical · Unlimited"
                                  : `Physical · ${item.product.stock} in stock`
                                : item.product.type === "access"
                                  ? `Access · ${item.product.access_months ?? "—"} mo`
                                  : "Subscription"
                            : item.partnerName}
                        </span>
                        {item.kind === "galene" && renderStockBadges(item.product)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        {item.kind === "galene" && canReorderGalene && (
                          <>
                            <button
                              type="button"
                              disabled={item.galeneIndex === 0}
                              onClick={() => void moveGalene(item.galeneIndex, -1)}
                              className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                              title="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={item.galeneIndex === storeProducts.length - 1}
                              onClick={() => void moveGalene(item.galeneIndex, 1)}
                              className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                              title="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        <a
                          href={previewHref}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-border p-1 text-fg-muted hover:text-fg"
                          title={`Preview ${previewHref}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        {item.kind === "galene" && canEdit && (
                          <button
                            type="button"
                            disabled={busyId === item.id || !storeConfigured}
                            onClick={() => void toggleArchiveGalene(item.product)}
                            className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-40"
                            title={item.status === "archived" ? "Unarchive to draft" : "Archive"}
                          >
                            {item.status === "archived" ? (
                              <ArchiveRestore className="h-3.5 w-3.5" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <div className="admin-mobile-bar">
          <button
            type="button"
            onClick={openNewModal}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>New product</span>
          </button>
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
