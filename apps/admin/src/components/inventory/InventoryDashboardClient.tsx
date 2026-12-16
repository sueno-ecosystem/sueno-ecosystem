"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  History,
  Mail,
  Minus,
  Package,
  Plus,
  Send,
  X,
} from "lucide-react";
import { formatDateTime, publicMediaUrl } from "@/lib/format";
import { buildMailtoHref, buildRestockTemplate, type EmailTemplate } from "@/lib/mailto";

type MovementRow = {
  id: string;
  type: string;
  quantity_delta: number;
  stock_after: number;
  reason: string | null;
  sku: string | null;
  order_id: string | null;
  created_at: string;
};

const MOVEMENT_LABELS: Record<string, string> = {
  sale: "Venta",
  return_restock: "Devolución (reingresada)",
  return_damaged: "Devolución (dañada)",
  restock_batch: "Nuevo lote",
  adjustment: "Ajuste manual",
};

export type InventoryRow = {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productStatus: string;
  coverKey: string | null;
  variantTitle: string;
  sku: string | null;
  stock: number;
  trackInventory: boolean;
  allowBackorder: boolean;
  lowStockThreshold: number;
  waitlistEmails: string[];
};

type InventoryFilter = "all" | "low" | "out" | "waitlist";

export function InventoryDashboardClient({
  initialRows,
  restockTemplate,
  canEdit,
  webBaseUrl,
}: {
  initialRows: InventoryRow[];
  restockTemplate?: EmailTemplate;
  canEdit: boolean;
  webBaseUrl: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<InventoryRow[]>(initialRows);
  const [filter, setFilter] = useState<InventoryFilter>("all");
  const [search, setSearch] = useState("");
  const [draftStock, setDraftStock] = useState<Record<string, string>>({});
  const [batchOpenId, setBatchOpenId] = useState<string | null>(null);
  const [batchQty, setBatchQty] = useState("10");
  const [batchNote, setBatchNote] = useState("");
  const [historyRow, setHistoryRow] = useState<InventoryRow | null>(null);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let waitlistTotal = 0;
    for (const r of rows) {
      if (r.trackInventory && r.stock <= 0) out += 1;
      else if (r.trackInventory && r.stock <= r.lowStockThreshold) low += 1;
      waitlistTotal += r.waitlistEmails.length;
    }
    return { total: rows.length, low, out, waitlistTotal };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "out" && !(r.trackInventory && r.stock <= 0)) return false;
      if (
        filter === "low" &&
        !(r.trackInventory && r.stock > 0 && r.stock <= r.lowStockThreshold)
      ) {
        return false;
      }
      if (filter === "waitlist" && r.waitlistEmails.length === 0) return false;
      if (q) {
        const hay = `${r.productName} ${r.variantTitle} ${r.sku ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filter, search]);

  async function saveVariantPatch(
    variantId: string,
    patch: {
      stock?: number;
      track_inventory?: boolean;
      allow_backorder?: boolean;
      movement_type?: "restock_batch" | "adjustment";
      reason?: string;
    }
  ) {
    if (!canEdit) return;
    setBusyId(variantId);
    setErrorMsg(null);
    setToast(null);
    try {
      const res = await fetch(`/api/inventory/${variantId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        variant?: {
          stock: number;
          track_inventory: boolean;
          allow_backorder: boolean;
        };
        error?: string;
      };
      if (!res.ok || !data.variant) {
        throw new Error(data.error ?? "No se pudo actualizar el inventario.");
      }
      setRows((prev) =>
        prev.map((r) =>
          r.id === variantId
            ? {
                ...r,
                stock: data.variant!.stock,
                trackInventory: data.variant!.track_inventory,
                allowBackorder: data.variant!.allow_backorder,
              }
            : r
        )
      );
      setDraftStock((prev) => {
        const next = { ...prev };
        delete next[variantId];
        return next;
      });
      setToast("Inventario actualizado.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo actualizar el inventario.");
    } finally {
      setBusyId(null);
    }
  }

  async function openHistory(row: InventoryRow) {
    setHistoryRow(row);
    setLoadingHistory(true);
    setMovements([]);
    try {
      const res = await fetch(`/api/inventory/${row.id}`);
      const data = (await res.json()) as { movements?: MovementRow[] };
      setMovements(data.movements ?? []);
    } catch {
      setMovements([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  async function sendRestockViaResend(variantId: string) {
    if (!canEdit) return;
    setBusyId(variantId);
    setErrorMsg(null);
    setToast(null);
    try {
      const res = await fetch(`/api/inventory/${variantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_restock_emails" }),
      });
      const data = (await res.json()) as { sentCount?: number; skipped?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error ?? "No se pudieron enviar los correos.");
      if (data.skipped) {
        setToast("Resend no está activado aún — usa 'Abrir correo' o configura RESEND_API_KEY.");
      } else {
        setRows((prev) =>
          prev.map((r) => (r.id === variantId ? { ...r, waitlistEmails: [] } : r))
        );
        setToast(`Se enviaron ${data.sentCount ?? 0} avisos automáticos por Resend.`);
        router.refresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al enviar avisos.");
    } finally {
      setBusyId(null);
    }
  }

  async function markRestockNotified(variantId: string) {
    if (!canEdit) return;
    setBusyId(variantId);
    setErrorMsg(null);
    setToast(null);
    try {
      const res = await fetch(`/api/inventory/${variantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_notified" }),
      });
      if (!res.ok) throw new Error("No se pudieron marcar los avisos.");
      setRows((prev) =>
        prev.map((r) => (r.id === variantId ? { ...r, waitlistEmails: [] } : r))
      );
      setToast("Lista de reposición marcada como avisada.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al marcar avisados.");
    } finally {
      setBusyId(null);
    }
  }

  async function copyRestockText(variantId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(variantId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Inventario</h1>
          <p className="text-sm text-fg-muted">
            Controla las unidades de cada pieza y avisa en un clic cuando vuelvan a estar
            disponibles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings/templates"
            className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
          >
            Editar plantillas
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
          >
            Ver catálogo de productos
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Variantes activas</p>
          <p className="mt-1 font-serif text-2xl text-fg">{counts.total}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("low")}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Bajo stock</p>
          <p className="mt-1 font-serif text-2xl text-amber-600 dark:text-amber-400">
            {counts.low}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("out")}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Agotadas</p>
          <p className="mt-1 font-serif text-2xl text-red-600 dark:text-red-400">{counts.out}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("waitlist")}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Esperando reposición</p>
          <p className="mt-1 font-serif text-2xl text-accent">{counts.waitlistTotal}</p>
        </button>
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

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
          {(
            [
              ["all", `Todas (${counts.total})`],
              ["low", `Bajo stock (${counts.low})`],
              ["out", `Agotadas (${counts.out})`],
              ["waitlist", `Lista de reposición (${counts.waitlistTotal})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`min-h-[32px] rounded px-2.5 py-1 transition ${
                filter === k
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar producto, talla o SKU…"
          className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg placeholder:text-fg-muted sm:w-60"
        />
      </div>

      {/* Inventory List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg p-10 text-center">
          <p className="text-sm font-medium text-fg">
            {rows.length === 0
              ? "Todavía no hay productos físicos con inventario"
              : "No hay variantes con este filtro"}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {rows.length === 0
              ? "Crea un producto físico en Galene Atelier para gestionar su stock aquí."
              : "Prueba quitando un filtro o buscando con otra palabra."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const thumb = publicMediaUrl(r.coverKey);
            const cleanVariant =
              r.variantTitle && r.variantTitle.trim().toLowerCase() !== "default"
                ? r.variantTitle
                : null;
            const currentVal = draftStock[r.id] ?? String(r.stock);
            const isOut = r.trackInventory && r.stock <= 0;
            const isLow = r.trackInventory && r.stock > 0 && r.stock <= r.lowStockThreshold;
            const productUrl = `${webBaseUrl.replace(/\/+$/, "")}/tienda/${r.productSlug}`;
            const restockTpl = buildRestockTemplate(
              {
                productName: r.productName,
                variantTitle: cleanVariant,
                productUrl,
              },
              restockTemplate
            );
            const restockHref = buildMailtoHref({
              bcc: r.waitlistEmails,
              subject: restockTpl.subject,
              body: restockTpl.body,
            });

            return (
              <div
                key={r.id}
                className="space-y-3 rounded-xl border border-border bg-bg p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {/* Product + Variant Info */}
                  <div className="flex min-w-0 items-center gap-3">
                    {thumb ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumb}
                        alt={r.productName}
                        className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-bg-subtle">
                        <Package className="h-5 w-5 text-fg-muted" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/products/${r.productId}`}
                        className="font-medium text-fg hover:text-accent hover:underline"
                      >
                        {r.productName}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                        {cleanVariant && <span>{cleanVariant}</span>}
                        {r.sku && <span className="font-mono text-[11px]">SKU: {r.sku}</span>}
                        {isOut && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-600 dark:text-red-400">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            <span>Agotado</span>
                          </span>
                        )}
                        {isLow && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Bajo stock
                          </span>
                        )}
                        {!r.trackInventory && (
                          <span className="rounded-full bg-bg-subtle px-2 py-0.5 text-[10px] text-fg-muted">
                            Sin límite
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Inline Stock Adjuster + Batch + History */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openHistory(r)}
                      className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-bg-subtle px-2.5 text-[11px] font-medium text-fg-muted hover:border-accent hover:text-fg"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>Historial</span>
                    </button>

                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setBatchOpenId((prev) => (prev === r.id ? null : r.id));
                            setBatchQty("10");
                            setBatchNote("");
                          }}
                          className="inline-flex h-9 items-center gap-1 rounded-md border border-accent/40 bg-accent/10 px-2.5 text-[11px] font-medium text-fg hover:border-accent"
                        >
                          <Plus className="h-3 w-3 text-accent" />
                          <span>Lote</span>
                        </button>

                        <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">
                          <input
                            type="checkbox"
                            checked={r.allowBackorder}
                            disabled={busyId === r.id}
                            onChange={(e) =>
                              void saveVariantPatch(r.id, { allow_backorder: e.target.checked })
                            }
                          />
                          <span>Sobre pedido</span>
                        </label>

                        <div className="flex items-center gap-1 rounded-lg border border-border bg-bg-subtle p-1">
                          <button
                            type="button"
                            disabled={busyId === r.id || r.stock <= 0}
                            onClick={() =>
                              void saveVariantPatch(r.id, {
                                stock: Math.max(0, r.stock - 1),
                                track_inventory: true,
                                movement_type: "adjustment",
                              })
                            }
                            aria-label="Restar 1 unidad"
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-bg text-fg hover:text-accent disabled:opacity-35"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            value={currentVal}
                            onChange={(e) =>
                              setDraftStock((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            onBlur={() => {
                              const parsed = parseInt(currentVal, 10);
                              if (Number.isFinite(parsed) && parsed >= 0 && parsed !== r.stock) {
                                void saveVariantPatch(r.id, {
                                  stock: parsed,
                                  track_inventory: true,
                                  movement_type: "adjustment",
                                });
                              }
                            }}
                            aria-label="Unidades en stock"
                            className="h-8 w-16 rounded-md bg-bg px-2 text-center font-mono text-sm font-semibold text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() =>
                              void saveVariantPatch(r.id, {
                                stock: r.stock + 1,
                                track_inventory: true,
                                movement_type: "restock_batch",
                              })
                            }
                            aria-label="Sumar 1 unidad"
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-bg text-fg hover:text-accent disabled:opacity-35"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline New Production Batch Form */}
                {batchOpenId === r.id && canEdit && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const qty = parseInt(batchQty, 10);
                      if (!Number.isFinite(qty) || qty <= 0) return;
                      await saveVariantPatch(r.id, {
                        stock: r.stock + qty,
                        track_inventory: true,
                        movement_type: "restock_batch",
                        reason: batchNote.trim() || `Ingreso de lote (+${qty})`,
                      });
                      setBatchOpenId(null);
                    }}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-subtle/60 p-3 text-xs"
                  >
                    <span className="font-medium text-fg">Sumar lote:</span>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={batchQty}
                      onChange={(e) => setBatchQty(e.target.value)}
                      className="h-9 w-20 rounded-md border border-border bg-bg px-2 text-center font-mono text-xs text-fg"
                    />
                    <input
                      value={batchNote}
                      onChange={(e) => setBatchNote(e.target.value)}
                      placeholder="Nota del lote (ej. Taller Colombia · Lote #3)"
                      className="h-9 min-w-[200px] flex-1 rounded-md border border-border bg-bg px-3 text-xs text-fg"
                    />
                    <button
                      type="submit"
                      disabled={busyId === r.id}
                      className="h-9 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg hover:opacity-90"
                    >
                      Registrar ingreso
                    </button>
                  </form>
                )}

                {/* Restock Waitlist Strip with 1-Click Mailto Template */}
                {r.waitlistEmails.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/35 bg-accent/10 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 text-fg">
                      <Bell className="h-3.5 w-3.5 text-accent" />
                      <span>
                        <strong>{r.waitlistEmails.length}</strong>{" "}
                        {r.waitlistEmails.length === 1
                          ? "persona espera reposición"
                          : "personas esperan reposición"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canEdit && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void sendRestockViaResend(r.id)}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-accent px-3 text-[11px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                        >
                          <Send className="h-3 w-3" />
                          <span>Enviar aviso automático</span>
                        </button>
                      )}
                      <a
                        href={restockHref}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg hover:border-accent"
                      >
                        <Mail className="h-3 w-3" />
                        <span>Abrir correo</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void copyRestockText(
                            r.id,
                            `${restockTpl.subject}\n\n${restockTpl.body}`
                          )
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg hover:border-accent"
                      >
                        {copiedId === r.id ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedId === r.id ? "Copiado" : "Copiar mensaje"}</span>
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => void markRestockNotified(r.id)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg-muted hover:text-fg"
                        >
                          <Check className="h-3 w-3" />
                          <span>Marcar avisados</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* INVENTORY LEDGER HISTORY MODAL */}
      {historyRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Historial de movimientos de inventario"
          onClick={() => setHistoryRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-bg shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border bg-bg-subtle/60 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-fg">
                  Historial · {historyRow.productName}
                </p>
                <p className="text-xs text-fg-muted">
                  Stock actual: <strong>{historyRow.stock}</strong>
                  {historyRow.sku ? ` · SKU: ${historyRow.sku}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryRow(null)}
                aria-label="Cerrar"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {loadingHistory ? (
                <p className="py-8 text-center text-xs text-fg-muted">Cargando movimientos…</p>
              ) : movements.length === 0 ? (
                <p className="py-8 text-center text-xs text-fg-muted">
                  Aún no hay movimientos registrados para esta variante. Cada venta, devolución o
                  ingreso de lote aparecerá aquí automáticamente.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {movements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-fg">
                          {MOVEMENT_LABELS[m.type] ?? m.type}
                        </p>
                        {m.reason && <p className="text-[11px] text-fg-muted">{m.reason}</p>}
                        <p className="text-[10px] text-fg-muted">
                          {formatDateTime(m.created_at)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right font-mono">
                        <p
                          className={`text-sm font-semibold ${
                            m.quantity_delta > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : m.quantity_delta < 0
                                ? "text-red-600 dark:text-red-400"
                                : "text-fg-muted"
                          }`}
                        >
                          {m.quantity_delta > 0 ? `+${m.quantity_delta}` : m.quantity_delta}
                        </p>
                        <p className="text-[10px] text-fg-muted">Saldo: {m.stock_after}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
