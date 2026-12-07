"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MapPin,
  Package,
  Truck,
  X,
} from "lucide-react";
import type { Json } from "@galene/shared";
import { formatDateTime, formatMinorCurrency } from "@/lib/format";
import {
  buildDeliveredTemplate,
  buildMailtoHref,
  buildShippedTemplate,
  type EmailTemplatesMap,
} from "@/lib/mailto";

export type OrderItem = {
  id: string;
  product_id: string | null;
  variant_title: string | null;
  email: string;
  quantity: number;
  amount: number;
  currency: string;
  status: string;
  fulfillment_status: string;
  carrier: string | null;
  tracking_number: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  internal_notes: string | null;
  shipping: Json | null;
  needs_manual_review: boolean;
  review_reason: string | null;
  return_status?: string;
  return_reason?: string | null;
  returned_at?: string | null;
  created_at: string;
};

type OrderFilter = "all" | "unfulfilled" | "shipped" | "delivered" | "review" | "refunded";

const PAYMENT_STATUS_ES: Record<string, string> = {
  paid: "Pagado",
  refunded: "Reembolsado",
  disputed: "En disputa",
  canceled: "Cancelado",
};

const FULFILLMENT_ES: Record<string, string> = {
  unfulfilled: "Por enviar",
  shipped: "Enviado",
  delivered: "Entregado",
};

function formatShippingAddress(shipping: Json | null): {
  name: string | null;
  lines: string[];
  copyText: string;
} {
  if (!shipping || typeof shipping !== "object" || Array.isArray(shipping)) {
    return { name: null, lines: [], copyText: "" };
  }
  const s = shipping as Record<string, unknown>;
  const name = typeof s.name === "string" && s.name.trim() ? s.name.trim() : null;
  const addr =
    s.address && typeof s.address === "object" && !Array.isArray(s.address)
      ? (s.address as Record<string, unknown>)
      : s;

  const lines: string[] = [];
  const line1 = typeof addr.line1 === "string" ? addr.line1.trim() : "";
  const line2 = typeof addr.line2 === "string" ? addr.line2.trim() : "";
  const city = typeof addr.city === "string" ? addr.city.trim() : "";
  const state = typeof addr.state === "string" ? addr.state.trim() : "";
  const postal = typeof addr.postal_code === "string" ? addr.postal_code.trim() : "";
  const country = typeof addr.country === "string" ? addr.country.trim() : "";

  if (line1) lines.push(line1);
  if (line2) lines.push(line2);
  const cityLine = [city, state, postal].filter(Boolean).join(", ");
  if (cityLine) lines.push(cityLine);
  if (country) lines.push(country);

  const copyParts = [...(name ? [name] : []), ...lines];
  return { name, lines, copyText: copyParts.join("\n") };
}

export function OrdersDashboardClient({
  initialOrders,
  productNameById,
  emailTemplates,
  canEdit,
  isOwner,
}: {
  initialOrders: OrderItem[];
  productNameById: Record<string, string>;
  emailTemplates?: EmailTemplatesMap;
  canEdit: boolean;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderItem[]>(initialOrders);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Popup edit state
  const [carrier, setCarrier] = useState("");
  const [tracking, setTracking] = useState("");
  const [notes, setNotes] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => (selectedId ? orders.find((o) => o.id === selectedId) ?? null : null),
    [orders, selectedId]
  );

  function openOrder(o: OrderItem) {
    setSelectedId(o.id);
    setCarrier(o.carrier ?? "");
    setTracking(o.tracking_number ?? "");
    setNotes(o.internal_notes ?? "");
    setReturnReason(o.return_reason ?? "");
    setCopied(false);
    setErrorMsg(null);
  }

  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedId(null);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedId]);

  const counts = useMemo(() => {
    let unfulfilled = 0;
    let shipped = 0;
    let delivered = 0;
    let review = 0;
    let refunded = 0;
    for (const o of orders) {
      if (o.needs_manual_review) review += 1;
      if (o.status === "refunded" || o.status === "canceled" || o.status === "disputed") {
        refunded += 1;
        continue;
      }
      if (o.fulfillment_status === "delivered") delivered += 1;
      else if (o.fulfillment_status === "shipped") shipped += 1;
      else unfulfilled += 1;
    }
    return { unfulfilled, shipped, delivered, review, refunded };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "review" && !o.needs_manual_review) return false;
      if (
        filter === "refunded" &&
        o.status !== "refunded" &&
        o.status !== "canceled" &&
        o.status !== "disputed"
      ) {
        return false;
      }
      if (filter === "unfulfilled" && (o.status !== "paid" || o.fulfillment_status !== "unfulfilled")) {
        return false;
      }
      if (filter === "shipped" && (o.status !== "paid" || o.fulfillment_status !== "shipped")) {
        return false;
      }
      if (filter === "delivered" && (o.status !== "paid" || o.fulfillment_status !== "delivered")) {
        return false;
      }

      if (q) {
        const prod = (o.product_id ? productNameById[o.product_id] : "") ?? "";
        const hay = `${prod} ${o.variant_title ?? ""} ${o.email} ${o.tracking_number ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, filter, search, productNameById]);

  async function updateOrder(patch: {
    fulfillment_status?: "unfulfilled" | "shipped" | "delivered";
    carrier?: string | null;
    tracking_number?: string | null;
    internal_notes?: string | null;
    needs_manual_review?: boolean;
    return_status?: "none" | "requested" | "received_restocked" | "received_damaged";
    return_reason?: string | null;
  }) {
    if (!canEdit || !selectedOrder) return;
    setSaving(true);
    setErrorMsg(null);
    setToast(null);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as {
        order?: OrderItem;
        emailSent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? "No se pudo actualizar el pedido.");
      }
      setOrders((prev) => prev.map((o) => (o.id === selectedOrder.id ? data.order! : o)));
      setToast(
        data.emailSent
          ? "Pedido actualizado y correo enviado automáticamente."
          : "Pedido actualizado."
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo actualizar el pedido.");
    } finally {
      setSaving(false);
    }
  }

  async function copyAddress(text: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Pedidos</h1>
          <p className="text-sm text-fg-muted">
            Haz clic en cualquier pedido para ver la dirección, agregar guía y marcar el envío.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings/templates"
            className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
          >
            Editar plantillas de correo
          </Link>
          {isOwner && (
            <Link
              href="/revenue/presales"
              className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
            >
              Ver preventas y reembolsos
            </Link>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("unfulfilled")}
          className="rounded-xl border border-[#E6D9C2] bg-[#FBF8F3] p-4 text-left text-[#1F2340] transition hover:border-[#B8893E]"
        >
          <p className="text-[11px] font-medium text-[#6B5430]">Por enviar</p>
          <p className="mt-1 font-serif text-2xl">{counts.unfulfilled}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("shipped")}
          className="rounded-xl border border-[#E6D9C2] bg-[#FBF8F3] p-4 text-left text-[#1F2340] transition hover:border-[#B8893E]"
        >
          <p className="text-[11px] font-medium text-[#6B5430]">Enviados</p>
          <p className="mt-1 font-serif text-2xl">{counts.shipped}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("delivered")}
          className="rounded-xl border border-[#E6D9C2] bg-[#FBF8F3] p-4 text-left text-[#1F2340] transition hover:border-[#B8893E]"
        >
          <p className="text-[11px] font-medium text-[#6B5430]">Entregados</p>
          <p className="mt-1 font-serif text-2xl">{counts.delivered}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("review")}
          className={`rounded-xl border p-4 text-left transition ${
            counts.review > 0
              ? "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200"
              : "border-[#E6D9C2] bg-[#FBF8F3] text-[#1F2340]"
          }`}
        >
          <p className="text-[11px] font-medium">Requieren revisión</p>
          <p className="mt-1 font-serif text-2xl">{counts.review}</p>
        </button>
      </div>

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
          {(
            [
              ["all", `Todos (${orders.length})`],
              ["unfulfilled", `Por enviar (${counts.unfulfilled})`],
              ["shipped", `Enviados (${counts.shipped})`],
              ["delivered", `Entregados (${counts.delivered})`],
              ["review", `Revisar (${counts.review})`],
              ["refunded", `Reembolsados (${counts.refunded})`],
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
          placeholder="Buscar comprador, producto o guía…"
          className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg placeholder:text-fg-muted sm:w-60"
        />
      </div>

      {/* Empty or Orders List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg p-10 text-center">
          <p className="text-sm font-medium text-fg">
            {orders.length === 0 ? "Todavía no hay pedidos" : "No hay pedidos con este filtro"}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {orders.length === 0
              ? "Cuando alguien compre un producto en la tienda, el pedido aparecerá aquí automáticamente."
              : "Prueba quitando un filtro o buscando con otra palabra."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((o) => {
            const prodName = (o.product_id ? productNameById[o.product_id] : null) ?? "Producto";
            const variant =
              o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
                ? o.variant_title
                : null;
            const fulfillLabel =
              o.status !== "paid"
                ? PAYMENT_STATUS_ES[o.status] ?? o.status
                : FULFILLMENT_ES[o.fulfillment_status] ?? "Por enviar";

            return (
              <button
                key={o.id}
                type="button"
                onClick={() => openOrder(o)}
                className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg p-4 text-left transition hover:border-accent hover:bg-bg-subtle/40"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-fg">
                      {prodName}
                      {variant && (
                        <span className="ml-1.5 font-normal text-fg-muted">· {variant}</span>
                      )}
                    </p>
                    <span className="rounded bg-bg-subtle px-1.5 py-0.5 text-[11px] text-fg-muted">
                      ×{o.quantity}
                    </span>
                    {o.needs_manual_review && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        <span>Revisar</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-fg-muted">
                    <span>{o.email}</span>
                    <span>·</span>
                    <span>{formatDateTime(o.created_at)}</span>
                    {o.tracking_number && (
                      <>
                        <span>·</span>
                        <span className="font-mono text-[11px] text-fg">
                          Guía: {o.tracking_number}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-fg">
                    {formatMinorCurrency(o.amount, o.currency)}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      o.status !== "paid"
                        ? "border-border bg-bg-subtle text-fg-muted"
                        : o.fulfillment_status === "delivered"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : o.fulfillment_status === "shipped"
                            ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {o.fulfillment_status === "delivered" && (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {o.fulfillment_status === "shipped" && <Truck className="h-3 w-3" />}
                    {o.fulfillment_status === "unfulfilled" && o.status === "paid" && (
                      <Package className="h-3 w-3" />
                    )}
                    <span>{fulfillLabel}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ORDER DETAIL & FULFILLMENT POPUP */}
      {selectedOrder && (() => {
        const prodName =
          (selectedOrder.product_id ? productNameById[selectedOrder.product_id] : null) ??
          "Producto";
        const variant =
          selectedOrder.variant_title &&
          selectedOrder.variant_title.trim().toLowerCase() !== "default"
            ? selectedOrder.variant_title
            : null;
        const addr = formatShippingAddress(selectedOrder.shipping);
        const shippedTpl = buildShippedTemplate(
          {
            productName: prodName,
            variantTitle: variant,
            carrier: carrier || selectedOrder.carrier,
            trackingNumber: tracking || selectedOrder.tracking_number,
          },
          emailTemplates?.shipped
        );
        const deliveredTpl = buildDeliveredTemplate(
          {
            productName: prodName,
            variantTitle: variant,
          },
          emailTemplates?.delivered
        );
        const activeEmailTpl =
          selectedOrder.fulfillment_status === "delivered" ? deliveredTpl : shippedTpl;
        const emailHref = buildMailtoHref({
          to: selectedOrder.email,
          subject: activeEmailTpl.subject,
          body: activeEmailTpl.body,
        });

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Detalle del pedido"
            onClick={() => setSelectedId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-bg shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border bg-bg-subtle/60 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-fg">
                    {prodName}
                    {variant ? ` · ${variant}` : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    Cantidad: {selectedOrder.quantity} ·{" "}
                    {formatMinorCurrency(selectedOrder.amount, selectedOrder.currency)} ·{" "}
                    {formatDateTime(selectedOrder.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-fg-muted hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                {errorMsg && (
                  <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                    {errorMsg}
                  </div>
                )}

                {selectedOrder.needs_manual_review && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                    <div>
                      <p className="font-semibold">Requiere revisión manual</p>
                      {selectedOrder.review_reason && (
                        <p className="mt-0.5 opacity-90">{selectedOrder.review_reason}</p>
                      )}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void updateOrder({ needs_manual_review: false })}
                        className="rounded-md bg-amber-600 px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90"
                      >
                        Marcar revisado
                      </button>
                    )}
                  </div>
                )}

                {/* Customer & Shipping Address */}
                <div className="space-y-2 rounded-xl border border-[#E6D9C2] bg-[#FBF8F3] p-4 text-[#1F2340]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold">
                      <MapPin className="h-3.5 w-3.5 text-[#B8893E]" />
                      <span>Comprador y envío</span>
                    </p>
                    {addr.copyText && (
                      <button
                        type="button"
                        onClick={() => void copyAddress(addr.copyText)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D8CBB8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B5430] hover:border-[#B8893E]"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? "Copiada" : "Copiar dirección"}</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#5A6B7E]">{selectedOrder.email}</p>
                  {addr.name && <p className="text-sm font-medium">{addr.name}</p>}
                  {addr.lines.length > 0 ? (
                    <div className="space-y-0.5 text-xs text-[#2B3050]">
                      {addr.lines.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-[#8E96A4]">
                      Sin dirección de envío registrada (producto digital o sin dirección).
                    </p>
                  )}
                </div>

                {/* Fulfillment Timeline */}
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-emerald-700 dark:text-emerald-300">
                    <p className="font-semibold">Pagado</p>
                    <p className="mt-0.5 text-[10px] opacity-80">
                      {formatDateTime(selectedOrder.created_at)}
                    </p>
                  </div>
                  <div
                    className={`rounded-lg border p-2.5 ${
                      selectedOrder.fulfillment_status === "shipped" ||
                      selectedOrder.fulfillment_status === "delivered"
                        ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                        : "border-border bg-bg-subtle text-fg-muted"
                    }`}
                  >
                    <p className="font-semibold">Enviado</p>
                    <p className="mt-0.5 text-[10px] opacity-80">
                      {selectedOrder.shipped_at ? formatDateTime(selectedOrder.shipped_at) : "Pendiente"}
                    </p>
                  </div>
                  <div
                    className={`rounded-lg border p-2.5 ${
                      selectedOrder.fulfillment_status === "delivered"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-bg-subtle text-fg-muted"
                    }`}
                  >
                    <p className="font-semibold">Entregado</p>
                    <p className="mt-0.5 text-[10px] opacity-80">
                      {selectedOrder.delivered_at
                        ? formatDateTime(selectedOrder.delivered_at)
                        : "Pendiente"}
                    </p>
                  </div>
                </div>

                {/* Tracking & Carrier Form */}
                {canEdit && (
                  <div className="space-y-3 rounded-xl border border-border bg-bg-subtle/40 p-4">
                    <p className="text-xs font-semibold text-fg">Seguimiento del envío</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label className="block text-[11px] text-fg-muted">Transportadora</label>
                        <input
                          value={carrier}
                          onChange={(e) => setCarrier(e.target.value)}
                          placeholder="Servientrega, Coordinadora, DHL…"
                          className="h-10 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] text-fg-muted">Número de guía</label>
                        <input
                          value={tracking}
                          onChange={(e) => setTracking(e.target.value)}
                          placeholder="Ej. 9123456789"
                          className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] text-fg-muted">
                        Notas internas (solo visibles para el equipo)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ej. Empacado con tarjeta de agradecimiento…"
                        className="w-full rounded-md border border-border bg-bg px-3 py-2 text-xs text-fg"
                      />
                    </div>

                    {/* 1-click Mailto & WhatsApp Template Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/35 bg-accent/10 px-3 py-2.5 text-xs">
                      <span className="font-medium text-fg">
                        {selectedOrder.fulfillment_status === "delivered"
                          ? "Aviso de entrega listo"
                          : "Aviso de envío con guía listo"}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={emailHref}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-accent px-3 text-[11px] font-medium text-accent-fg hover:opacity-90"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>Abrir correo</span>
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(activeEmailTpl.body);
                              setCopiedMsg(true);
                              setTimeout(() => setCopiedMsg(false), 2000);
                            } catch {
                              // ignore
                            }
                          }}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg hover:border-accent"
                        >
                          {copiedMsg ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedMsg ? "Copiado" : "Copiar para WhatsApp"}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          void updateOrder({
                            carrier: carrier.trim() || null,
                            tracking_number: tracking.trim() || null,
                            internal_notes: notes.trim() || null,
                          })
                        }
                        className="min-h-[36px] rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
                      >
                        Guardar notas
                      </button>

                      {selectedOrder.fulfillment_status === "unfulfilled" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void updateOrder({
                              fulfillment_status: "shipped",
                              carrier: carrier.trim() || null,
                              tracking_number: tracking.trim() || null,
                              internal_notes: notes.trim() || null,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>Marcar como enviado</span>
                        </button>
                      )}

                      {selectedOrder.fulfillment_status !== "delivered" && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void updateOrder({
                              fulfillment_status: "delivered",
                              carrier: carrier.trim() || null,
                              tracking_number: tracking.trim() || null,
                              internal_notes: notes.trim() || null,
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-emerald-600 px-4 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Marcar como entregado</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Physical Return & Inventory Reconciliation Card */}
                {canEdit && (
                  <div className="space-y-2.5 rounded-xl border border-border bg-bg p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-fg">Devolución e inventario</p>
                      {selectedOrder.return_status && selectedOrder.return_status !== "none" && (
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {selectedOrder.return_status === "received_restocked"
                            ? "Reingresado al inventario"
                            : selectedOrder.return_status === "received_damaged"
                              ? "Recibido dañado (no sumado)"
                              : "Devolución solicitada"}
                        </span>
                      )}
                    </div>

                    {selectedOrder.return_status === "received_restocked" ||
                    selectedOrder.return_status === "received_damaged" ? (
                      <p className="text-xs text-fg-muted">
                        Registrada el{" "}
                        {selectedOrder.returned_at
                          ? formatDateTime(selectedOrder.returned_at)
                          : "—"}
                        {selectedOrder.return_reason ? ` · ${selectedOrder.return_reason}` : ""}
                      </p>
                    ) : (
                      <>
                        <input
                          value={returnReason}
                          onChange={(e) => setReturnReason(e.target.value)}
                          placeholder="Motivo de la devolución (opcional)…"
                          className="h-9 w-full rounded-md border border-border bg-bg-subtle px-3 text-xs text-fg"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void updateOrder({
                                return_status: "received_restocked",
                                return_reason: returnReason.trim() || null,
                              })
                            }
                            className="min-h-[34px] rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
                          >
                            Buen estado (+{selectedOrder.quantity} al inventario)
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void updateOrder({
                                return_status: "received_damaged",
                                return_reason: returnReason.trim() || null,
                              })
                            }
                            className="min-h-[34px] rounded-md border border-red-500/30 bg-red-500/10 px-3 text-[11px] font-medium text-red-600 hover:bg-red-500/20 disabled:opacity-50 dark:text-red-400"
                          >
                            Dañado (no sumar al stock)
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
