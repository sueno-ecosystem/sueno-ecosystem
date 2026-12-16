"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Plus,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { formatMinorCurrency, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

export type StoreProductRow = Database["public"]["Tables"]["store_products"]["Row"];
export type StorePriceRow = Database["public"]["Tables"]["store_product_prices"]["Row"];
export type StoreImageRow = Database["public"]["Tables"]["store_product_images"]["Row"];

export interface StoreVariantSummary {
  activeCount: number;
  totalStock: number;
  trackedCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  backorderPending: number;
}

export interface StoreProductWithMeta extends StoreProductRow {
  activePrices: StorePriceRow[];
  primaryImageKey: string | null;
  variantSummary?: StoreVariantSummary;
}

const STATUS_FILTERS = ["all", "draft", "active", "archived"] as const;

const TYPE_LABELS: Record<string, string> = {
  access: "Access pass",
  physical: "Physical",
  subscription: "Subscription",
};

export function StoreProductsTable({
  initialProducts,
  role,
  webBaseUrl,
  stripeConfigured,
  openNewOnMount = false,
}: {
  initialProducts: StoreProductWithMeta[];
  role: AdminRole;
  webBaseUrl: string;
  stripeConfigured: boolean;
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [products, setProducts] = useState<StoreProductWithMeta[]>(initialProducts);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create modal state
  const [newOpen, setNewOpen] = useState(openNewOnMount && canEdit);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newType, setNewType] = useState<"access" | "physical">("access");
  const [newAccessMonths, setNewAccessMonths] = useState("12");
  const [newStock, setNewStock] = useState("");
  const [newCurrency, setNewCurrency] = useState<"usd" | "cop">("usd");
  const [newAmountMajor, setNewAmountMajor] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, statusFilter, search]);

  const canReorder = canEdit && statusFilter === "all" && search.trim() === "";

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !newName.trim()) return;
    setCreating(true);
    setCreateError(null);

    try {
      const slug = (slugTouched ? newSlug : slugify(newName)).trim();
      if (!slug) throw new Error("Slug is required.");

      let initial_price: { amount: number; currency: "usd" | "cop"; interval: null } | undefined;
      if (isOwner && newAmountMajor.trim() !== "") {
        const parsed = Number(newAmountMajor.replace(/,/g, ""));
        if (!Number.isFinite(parsed) || parsed <= 0) {
          throw new Error("Enter a valid positive price.");
        }
        initial_price = {
          amount: Math.round(parsed * 100),
          currency: newCurrency,
          interval: null,
        };
      }

      const payload: Record<string, unknown> = {
        name: newName.trim(),
        slug,
        type: newType,
        ...(newType === "access"
          ? { access_months: Math.max(1, parseInt(newAccessMonths, 10) || 12) }
          : {
              requires_shipping: true,
              stock: newStock.trim() === "" ? null : Math.max(0, parseInt(newStock, 10) || 0),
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

  async function toggleArchive(product: StoreProductWithMeta) {
    if (!canEdit) return;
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

      setProducts((prev) =>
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

  async function moveProduct(index: number, direction: -1 | 1) {
    if (!canReorder) return;
    const target = index + direction;
    if (target < 0 || target >= products.length) return;

    const next = [...products];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setProducts(next);

    try {
      const res = await fetch("/api/store-products/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: next.map((p) => p.id) }),
      });
      if (!res.ok) {
        setProducts(products);
        setToast("Failed to save new order.");
      }
    } catch {
      setProducts(products);
      setToast("Failed to save new order.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Store Products</h1>
          <p className="text-sm text-fg-muted">
            Direct Galene products synced with Stripe (Supabase is source of truth; R2 for images).
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            disabled={!stripeConfigured}
            title={!stripeConfigured ? "Configure Stripe Restricted Key (rk_*) first" : undefined}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New product</span>
          </button>
        )}
      </div>

      {!stripeConfigured && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-600 dark:text-amber-400">
          Store management is not configured in this environment. Set{" "}
          <code>STRIPE_SECRET_KEY</code> (<code>rk_*</code>) and{" "}
          <code>SUPABASE_SERVICE_ROLE_KEY</code> to create, edit, or sync store products.
        </div>
      )}

      {toast && (
        <div className="rounded-md border border-border bg-bg-subtle px-4 py-2 text-xs text-fg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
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
              {s}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug…"
          className="h-8 w-56 rounded-md border border-border bg-bg px-2.5 text-xs text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-bg">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            <tr>
              {canReorder && <th className="w-16 px-3 py-2.5 font-medium">Order</th>}
              <th className="px-4 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">Type</th>
              <th className="px-4 py-2.5 font-medium">Active price</th>
              <th className="px-4 py-2.5 font-medium">Inventory / Access</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={canReorder ? 7 : 6}
                  className="px-4 py-10 text-center text-sm text-fg-muted"
                >
                  No store products found.
                </td>
              </tr>
            ) : (
              filtered.map((p, idx) => {
                const thumb = publicMediaUrl(p.primaryImageKey);
                const previewHref = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${p.slug}`;
                return (
                  <tr
                    key={p.id}
                    onClick={() => router.push(`/products/${p.id}`)}
                    className="cursor-pointer hover:bg-bg-subtle"
                  >
                    {canReorder && (
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void moveProduct(idx, -1)}
                            className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === products.length - 1}
                            onClick={() => void moveProduct(idx, 1)}
                            className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {thumb ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={thumb}
                            alt={p.name}
                            className="h-9 w-9 shrink-0 rounded border border-border object-cover"
                          />
                        ) : (
                          <div className="h-9 w-9 shrink-0 rounded border border-border bg-bg-muted" />
                        )}
                        <div>
                          <p className="font-medium text-fg">{p.name}</p>
                          <p className="font-mono text-[11px] text-fg-muted">/{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {TYPE_LABELS[p.type] ?? p.type}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-fg">
                      {p.activePrices.length > 0
                        ? p.activePrices
                            .map((pr) => formatMinorCurrency(pr.amount, pr.currency))
                            .join(" · ")
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {p.type === "physical"
                        ? p.stock === null
                          ? "Unlimited"
                          : `${p.stock} in stock`
                        : p.type === "access"
                          ? p.access_months
                            ? `${p.access_months} mo`
                            : "—"
                          : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td
                      className="px-4 py-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={previewHref}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-border p-1.5 text-fg-muted hover:text-fg"
                          title={`Preview ${previewHref}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        {canEdit && (
                          <button
                            type="button"
                            disabled={busyId === p.id || !stripeConfigured}
                            onClick={() => void toggleArchive(p)}
                            className="rounded border border-border p-1.5 text-fg-muted hover:text-fg disabled:opacity-40"
                            title={p.status === "archived" ? "Unarchive to draft" : "Archive"}
                          >
                            {p.status === "archived" ? (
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

      {newOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={() => setNewOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-border bg-bg p-6 shadow-lg"
          >
            <h2 className="text-base font-semibold text-fg">New store product</h2>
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
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      if (!slugTouched) setNewSlug(slugify(e.target.value));
                    }}
                    placeholder="Galene Founding Pass"
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Slug</label>
                  <input
                    required
                    maxLength={120}
                    value={newSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                    }}
                    placeholder="founding-pass"
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as "access" | "physical")}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none"
                  >
                    <option value="access">Access pass (one-time)</option>
                    <option value="physical">Physical product</option>
                    <option value="subscription" disabled>
                      Subscription (coming soon)
                    </option>
                  </select>
                </div>

                {newType === "access" ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-fg">Access months</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={newAccessMonths}
                      onChange={(e) => setNewAccessMonths(e.target.value)}
                      className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none"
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
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      placeholder="e.g. 50"
                      className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg focus:border-accent focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {isOwner ? (
                <div className="rounded-md border border-border bg-bg-subtle p-3.5">
                  <p className="text-xs font-medium text-fg">Initial price (optional, owner-only)</p>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <select
                      value={newCurrency}
                      onChange={(e) => setNewCurrency(e.target.value as "usd" | "cop")}
                      className="h-9 rounded-md border border-border bg-bg px-2.5 text-xs uppercase text-fg"
                    >
                      <option value="usd">USD</option>
                      <option value="cop">COP</option>
                    </select>
                    <input
                      type="number"
                      step={newCurrency === "cop" ? "1" : "0.01"}
                      min={newCurrency === "cop" ? "1" : "0.50"}
                      value={newAmountMajor}
                      onChange={(e) => setNewAmountMajor(e.target.value)}
                      placeholder={newCurrency === "cop" ? "120000" : "29.00"}
                      className="h-9 rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg focus:border-accent focus:outline-none"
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

            <div className="mt-6 flex justify-end gap-3 border-t border-border pt-4">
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
          </form>
        </div>
      )}
    </div>
  );
}
