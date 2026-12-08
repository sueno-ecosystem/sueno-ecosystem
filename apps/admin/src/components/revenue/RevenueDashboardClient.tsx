"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  ExternalLink,
  PackageCheck,
  Receipt,
  Repeat,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { formatDateTime, formatMinorCurrency } from "@/lib/format";

export interface RevenueOrderRow {
  id: string;
  product_id: string | null;
  product_name: string;
  variant_title: string | null;
  email: string;
  quantity: number;
  amount: number;
  currency: string;
  status: string;
  fulfillment_status: string;
  return_status: string;
  created_at: string;
}

type RangeKey = "7d" | "30d" | "90d" | "year" | "all";
type CurrencyFilter = "all" | "cop" | "usd";

const RANGES: Array<{ key: RangeKey; label: string; days: number | null }> = [
  { key: "7d", label: "7 días", days: 7 },
  { key: "30d", label: "30 días", days: 30 },
  { key: "90d", label: "90 días", days: 90 },
  { key: "year", label: "Este año", days: 365 },
  { key: "all", label: "Todo", days: null },
];

/** Escape CSV cells against spreadsheet formula injection per docs/security.md §2.6 */
function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatMapTotals(totals: Map<string, number>, fallbackCurrency: CurrencyFilter): string {
  const entries = Array.from(totals.entries()).filter(([, amt]) => amt !== 0);
  if (entries.length === 0) {
    return fallbackCurrency === "usd" ? "$0.00 USD" : "$0";
  }
  return entries.map(([cur, amt]) => formatMinorCurrency(amt, cur)).join(" · ");
}

function shortDateLabel(date: Date, monthly: boolean): string {
  if (monthly) {
    return date.toLocaleDateString("es-CO", { month: "short" }).replace(".", "");
  }
  return date.toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");
}

export function RevenueDashboardClient({
  orders,
  livemode,
  presalesCount,
  presaleTotalCents,
  activeMembersCount,
  membershipEnabled,
}: {
  orders: RevenueOrderRow[];
  livemode: boolean;
  presalesCount: number;
  presaleTotalCents: number;
  activeMembersCount: number;
  membershipEnabled: boolean;
}) {
  const [range, setRange] = useState<RangeKey>("30d");
  const [currency, setCurrency] = useState<CurrencyFilter>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "refunded">("all");
  const [nowMs] = useState(() => Date.now());

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) set.add(o.currency.toLowerCase());
    return set;
  }, [orders]);

  const { currentOrders, prevOrders } = useMemo(() => {
    const rangeObj = RANGES.find((r) => r.key === range);
    const byCur = (o: RevenueOrderRow) =>
      currency === "all" || o.currency.toLowerCase() === currency;

    if (!rangeObj || rangeObj.days === null) {
      return {
        currentOrders: orders.filter(byCur),
        prevOrders: [] as RevenueOrderRow[],
      };
    }

    const windowMs = rangeObj.days * 24 * 60 * 60 * 1000;
    const startMs = nowMs - windowMs;
    const prevStartMs = startMs - windowMs;

    const curr: RevenueOrderRow[] = [];
    const prev: RevenueOrderRow[] = [];
    for (const o of orders) {
      if (!byCur(o)) continue;
      const t = new Date(o.created_at).getTime();
      if (t >= startMs) curr.push(o);
      else if (t >= prevStartMs && t < startMs) prev.push(o);
    }
    return { currentOrders: curr, prevOrders: prev };
  }, [orders, range, currency, nowMs]);

  const metrics = useMemo(() => {
    const netByCur = new Map<string, number>();
    const prevNetByCur = new Map<string, number>();
    const refundedByCur = new Map<string, number>();
    const unfulfilledByCur = new Map<string, number>();

    let paidCount = 0;
    let unitsSold = 0;
    let refundedCount = 0;
    let unfulfilledCount = 0;

    const buyerCounts = new Map<string, number>();

    for (const o of currentOrders) {
      const cur = o.currency.toLowerCase();
      if (o.status === "paid") {
        paidCount += 1;
        unitsSold += o.quantity;
        netByCur.set(cur, (netByCur.get(cur) ?? 0) + o.amount);

        const email = o.email.trim().toLowerCase();
        if (email) buyerCounts.set(email, (buyerCounts.get(email) ?? 0) + 1);

        if (o.fulfillment_status === "unfulfilled") {
          unfulfilledCount += 1;
          unfulfilledByCur.set(cur, (unfulfilledByCur.get(cur) ?? 0) + o.amount);
        }
      } else if (o.status === "refunded" || o.status === "disputed") {
        refundedCount += 1;
        refundedByCur.set(cur, (refundedByCur.get(cur) ?? 0) + o.amount);
      }
    }

    let prevPaidCount = 0;
    for (const o of prevOrders) {
      const cur = o.currency.toLowerCase();
      if (o.status === "paid") {
        prevPaidCount += 1;
        prevNetByCur.set(cur, (prevNetByCur.get(cur) ?? 0) + o.amount);
      }
    }

    // AOV per currency
    const aovByCur = new Map<string, number>();
    const paidCountByCur = new Map<string, number>();
    for (const o of currentOrders) {
      if (o.status !== "paid") continue;
      const cur = o.currency.toLowerCase();
      paidCountByCur.set(cur, (paidCountByCur.get(cur) ?? 0) + 1);
    }
    for (const [cur, sum] of netByCur.entries()) {
      const cnt = paidCountByCur.get(cur) ?? 1;
      aovByCur.set(cur, Math.round(sum / cnt));
    }

    // Delta vs previous period (only meaningful when single currency or order count)
    const ordersDeltaPct =
      prevPaidCount > 0 ? Math.round(((paidCount - prevPaidCount) / prevPaidCount) * 100) : null;

    let revDeltaPct: number | null = null;
    if (currency !== "all") {
      const currVal = netByCur.get(currency) ?? 0;
      const prevVal = prevNetByCur.get(currency) ?? 0;
      if (prevVal > 0) revDeltaPct = Math.round(((currVal - prevVal) / prevVal) * 100);
    } else if (netByCur.size === 1) {
      const onlyCur = Array.from(netByCur.keys())[0];
      const currVal = netByCur.get(onlyCur) ?? 0;
      const prevVal = prevNetByCur.get(onlyCur) ?? 0;
      if (prevVal > 0) revDeltaPct = Math.round(((currVal - prevVal) / prevVal) * 100);
    }

    const uniqueBuyers = buyerCounts.size;
    const repeatBuyers = Array.from(buyerCounts.values()).filter((c) => c > 1).length;
    const totalAttempts = paidCount + refundedCount;
    const refundRatePct =
      totalAttempts > 0 ? Math.round((refundedCount / totalAttempts) * 100) : 0;

    return {
      netByCur,
      refundedByCur,
      unfulfilledByCur,
      aovByCur,
      paidCount,
      unitsSold,
      refundedCount,
      unfulfilledCount,
      uniqueBuyers,
      repeatBuyers,
      refundRatePct,
      ordersDeltaPct,
      revDeltaPct,
    };
  }, [currentOrders, prevOrders, currency]);

  // Build visual timeline chart buckets
  const chartData = useMemo(() => {
    const monthly = range === "year" || range === "all";
    const bucketCount = range === "7d" ? 7 : range === "30d" ? 15 : range === "90d" ? 12 : 6;
    const buckets: Array<{
      key: string;
      label: string;
      orders: number;
      amount: number;
    }> = [];

    const activeCur =
      currency !== "all"
        ? currency
        : metrics.netByCur.size === 1
          ? Array.from(metrics.netByCur.keys())[0]
          : null;

    if (monthly) {
      const base = new Date(nowMs);
      for (let i = bucketCount - 1; i >= 0; i--) {
        const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        buckets.push({ key, label: shortDateLabel(d, true), orders: 0, amount: 0 });
      }
      const byKey = new Map(buckets.map((b) => [b.key, b]));
      for (const o of currentOrders) {
        if (o.status !== "paid") continue;
        const d = new Date(o.created_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const bucket = byKey.get(key);
        if (bucket) {
          bucket.orders += 1;
          if (activeCur && o.currency.toLowerCase() === activeCur) {
            bucket.amount += o.amount;
          }
        }
      }
    } else {
      const totalDays = range === "7d" ? 7 : range === "30d" ? 30 : 90;
      const stepDays = Math.max(1, Math.round(totalDays / bucketCount));
      for (let i = bucketCount - 1; i >= 0; i--) {
        const end = nowMs - i * stepDays * 24 * 60 * 60 * 1000;
        const start = end - stepDays * 24 * 60 * 60 * 1000;
        const d = new Date(end);
        let ord = 0;
        let amt = 0;
        for (const o of currentOrders) {
          if (o.status !== "paid") continue;
          const t = new Date(o.created_at).getTime();
          if (t >= start && t < end) {
            ord += 1;
            if (activeCur && o.currency.toLowerCase() === activeCur) {
              amt += o.amount;
            }
          }
        }
        buckets.push({
          key: String(i),
          label: shortDateLabel(d, false),
          orders: ord,
          amount: amt,
        });
      }
    }

    const useAmount = Boolean(activeCur);
    const maxVal = Math.max(
      1,
      ...buckets.map((b) => (useAmount ? b.amount : b.orders))
    );
    return { buckets, maxVal, useAmount, activeCur };
  }, [currentOrders, range, currency, metrics.netByCur, nowMs]);

  // Product & variant breakdown
  const productBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string | null;
        name: string;
        variant: string | null;
        units: number;
        orders: number;
        revenueByCur: Map<string, number>;
      }
    >();

    for (const o of currentOrders) {
      if (o.status !== "paid") continue;
      const cleanVar =
        o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
          ? o.variant_title.trim()
          : null;
      const key = `${o.product_id ?? o.product_name}::${cleanVar ?? ""}`;
      const existing = map.get(key) ?? {
        productId: o.product_id,
        name: o.product_name,
        variant: cleanVar,
        units: 0,
        orders: 0,
        revenueByCur: new Map<string, number>(),
      };
      existing.units += o.quantity;
      existing.orders += 1;
      const cur = o.currency.toLowerCase();
      existing.revenueByCur.set(cur, (existing.revenueByCur.get(cur) ?? 0) + o.amount);
      map.set(key, existing);
    }

    const rows = Array.from(map.values()).sort((a, b) => b.units - a.units);
    const maxUnits = Math.max(1, ...rows.map((r) => r.units));
    return { rows: rows.slice(0, 8), maxUnits };
  }, [currentOrders]);

  const filteredMovements = useMemo(() => {
    return currentOrders.filter((o) => {
      if (statusFilter === "paid") return o.status === "paid";
      if (statusFilter === "refunded") return o.status === "refunded" || o.status === "disputed";
      return true;
    });
  }, [currentOrders, statusFilter]);

  function exportAccountantCsv() {
    const header = [
      "Fecha",
      "Referencia",
      "Cliente",
      "Producto",
      "Variante",
      "Cantidad",
      "Monto",
      "Moneda",
      "Estado pago",
      "Envío",
      "Devolución",
    ]
      .map(escapeCsvCell)
      .join(",");

    const rows = currentOrders.map((o) => {
      const major = (o.amount / 100).toFixed(o.currency.toLowerCase() === "cop" ? 0 : 2);
      const cleanVar =
        o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
          ? o.variant_title
          : "";
      return [
        o.created_at,
        `#${o.id.slice(0, 8).toUpperCase()}`,
        o.email,
        o.product_name,
        cleanVar,
        String(o.quantity),
        major,
        o.currency.toUpperCase(),
        o.status,
        o.fulfillment_status,
        o.return_status,
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `galene-ingresos-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const stripePayoutsUrl = livemode
    ? "https://dashboard.stripe.com/payouts"
    : "https://dashboard.stripe.com/test/payouts";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A6528]">
            Galene · Finanzas de tienda
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-medium tracking-tight text-fg">
            Ingresos
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Pulso de ventas, ticket promedio, productos líderes y reporte listo para contabilidad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={exportAccountantCsv}
            disabled={currentOrders.length === 0}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-3.5 font-semibold text-[#F6F1E9] transition hover:bg-[#23284A] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#E9CD92]" />
            <span>Exportar CSV contable</span>
          </button>

          <a
            href={stripePayoutsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
          >
            <span>Depósitos en Stripe</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#8A6528]" />
          </a>

          {presalesCount > 0 && (
            <Link
              href="/revenue/presales"
              className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
            >
              Preventas ({presalesCount} · {formatMinorCurrency(presaleTotalCents, "usd")})
            </Link>
          )}
          {membershipEnabled && (
            <Link
              href="/revenue/members"
              className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
            >
              Miembros ({activeMembersCount})
            </Link>
          )}
        </div>
      </div>

      {/* Interactive Period & Currency Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-subtle p-3">
        <div className="flex flex-wrap items-center gap-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition ${
                range === r.key
                  ? "bg-[#161A31] text-[#E9CD92]"
                  : "text-fg-muted hover:bg-bg hover:text-fg"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-fg-muted">Moneda:</span>
          {(["all", "cop", "usd"] as const).map((c) => {
            const disabled = c !== "all" && !availableCurrencies.has(c) && orders.length > 0;
            return (
              <button
                key={c}
                type="button"
                disabled={disabled}
                onClick={() => setCurrency(c)}
                className={`h-7 rounded-md px-2.5 text-[11px] font-semibold uppercase transition disabled:opacity-35 ${
                  currency === c
                    ? "bg-[#B8893E] text-[#161A31]"
                    : "border border-border bg-bg text-fg-muted hover:text-fg"
                }`}
              >
                {c === "all" ? "Todas" : c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Operational Cash-Flow Alert: Paid but Unfulfilled */}
      {metrics.unfulfilledCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8C5A0] bg-[#F4EFE6] px-5 py-3.5 text-[#1F2340]">
          <div className="flex items-center gap-3">
            <PackageCheck className="h-5 w-5 shrink-0 text-[#8A6528]" />
            <div className="text-xs">
              <p className="font-semibold">
                {metrics.unfulfilledCount}{" "}
                {metrics.unfulfilledCount === 1
                  ? "pedido pagado pendiente por despachar"
                  : "pedidos pagados pendientes por despachar"}{" "}
                ({formatMapTotals(metrics.unfulfilledByCur, currency)})
              </p>
              <p className="text-[#5A6B7E]">
                El dinero ya entró en Stripe — agrégale la transportadora y guía en Pedidos.
              </p>
            </div>
          </div>
          <Link
            href="/orders"
            className="inline-flex h-8 items-center rounded-lg bg-[#161A31] px-3 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A]"
          >
            Ir a Pedidos →
          </Link>
        </div>
      )}

      {/* 4 Founder KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Ingresos netos
            </p>
            <TrendingUp className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">
            {formatMapTotals(metrics.netByCur, currency)}
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-fg-muted">
            {metrics.revDeltaPct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 font-medium ${
                  metrics.revDeltaPct >= 0 ? "text-emerald-600" : "text-red-500"
                }`}
              >
                {metrics.revDeltaPct >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {metrics.revDeltaPct >= 0 ? `+${metrics.revDeltaPct}%` : `${metrics.revDeltaPct}%`} vs
                período anterior
              </span>
            ) : (
              <span>
                {metrics.paidCount} {metrics.paidCount === 1 ? "venta" : "ventas"} ·{" "}
                {metrics.unitsSold} {metrics.unitsSold === 1 ? "unidad" : "unidades"}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Ticket promedio
            </p>
            <Receipt className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">
            {formatMapTotals(metrics.aovByCur, currency)}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {metrics.paidCount} {metrics.paidCount === 1 ? "pedido" : "pedidos"} en este período
            {metrics.ordersDeltaPct !== null
              ? ` (${metrics.ordersDeltaPct >= 0 ? "+" : ""}${metrics.ordersDeltaPct}%)`
              : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Clientas únicas
            </p>
            <Repeat className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">{metrics.uniqueBuyers}</p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {metrics.repeatBuyers > 0
              ? `${metrics.repeatBuyers} volvieron a comprar`
              : "Aún sin recompras en este período"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Reembolsos
            </p>
            <ShoppingBag className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">
            {formatMapTotals(metrics.refundedByCur, currency)}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {metrics.refundedCount} {metrics.refundedCount === 1 ? "pedido" : "pedidos"} (
            {metrics.refundRatePct}% tasa)
          </p>
        </div>
      </div>

      {/* Visual Sales Momentum Bar Chart */}
      <section className="rounded-2xl border border-border bg-bg p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-fg">Ritmo de ventas</h2>
            <p className="text-xs text-fg-muted">
              {chartData.useAmount && chartData.activeCur
                ? `Ingresos en ${chartData.activeCur.toUpperCase()} durante el período seleccionado.`
                : "Cantidad de pedidos pagados (elige COP o USD arriba para ver el gráfico por monto)."}
            </p>
          </div>
          <span className="text-[11px] font-medium text-fg-muted">
            {metrics.unitsSold} {metrics.unitsSold === 1 ? "unidad vendida" : "unidades vendidas"}
          </span>
        </div>

        <div className="mt-6 flex h-44 items-end gap-2">
          {chartData.buckets.map((b) => {
            const rawVal = chartData.useAmount ? b.amount : b.orders;
            const pct = rawVal > 0 ? Math.max(8, Math.round((rawVal / chartData.maxVal) * 100)) : 2;
            const tooltip =
              chartData.useAmount && chartData.activeCur
                ? `${b.label}: ${formatMinorCurrency(b.amount, chartData.activeCur)} (${b.orders} pedidos)`
                : `${b.label}: ${b.orders} pedidos`;

            return (
              <div
                key={b.key}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                title={tooltip}
              >
                <span className="text-[10px] font-medium text-fg-muted opacity-0 transition group-hover:opacity-100">
                  {b.orders > 0 ? b.orders : ""}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      rawVal > 0
                        ? "bg-[#B8893E] group-hover:bg-[#161A31]"
                        : "bg-border/60"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="truncate text-[10px] text-fg-muted">{b.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2-Column Actionable Breakdown: Products & Filtered Ledger */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top Products & Variants with Revenue Share Bars */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-fg">Qué se está vendiendo más</h2>
              <p className="text-xs text-fg-muted">Desglose por producto y variante.</p>
            </div>
            <Link href="/products" className="text-xs font-medium text-[#8A6528] hover:underline">
              Ver catálogo →
            </Link>
          </div>

          {productBreakdown.rows.length === 0 ? (
            <p className="py-10 text-center text-xs text-fg-muted">
              No hay ventas pagadas en este período todavía.
            </p>
          ) : (
            <div className="space-y-3.5">
              {productBreakdown.rows.map((row) => {
                const widthPct = Math.max(
                  6,
                  Math.round((row.units / productBreakdown.maxUnits) * 100)
                );
                return (
                  <div key={`${row.productId ?? row.name}-${row.variant ?? ""}`} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        {row.productId ? (
                          <Link
                            href={`/products/${row.productId}`}
                            className="font-semibold text-fg hover:text-accent hover:underline"
                          >
                            {row.name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-fg">{row.name}</span>
                        )}
                        {row.variant && (
                          <span className="ml-1.5 rounded-full bg-bg-subtle px-2 py-0.5 text-[10px] text-fg-muted">
                            {row.variant}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono font-semibold text-fg">
                        {formatMapTotals(row.revenueByCur, currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg-subtle">
                        <div
                          className="h-full rounded-full bg-[#B8893E]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="shrink-0 text-[11px] text-fg-muted">
                        {row.units} {row.units === 1 ? "und." : "unds."}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Filtered Movements Ledger */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">Movimientos del período</h2>
              <p className="text-xs text-fg-muted">
                {filteredMovements.length}{" "}
                {filteredMovements.length === 1 ? "registro" : "registros"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { k: "all" as const, l: "Todos" },
                  { k: "paid" as const, l: "Pagados" },
                  { k: "refunded" as const, l: "Reembolsos" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setStatusFilter(tab.k)}
                  className={`h-7 rounded-md px-2.5 text-[11px] font-medium transition ${
                    statusFilter === tab.k
                      ? "bg-[#161A31] text-[#E9CD92]"
                      : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
                  }`}
                >
                  {tab.l}
                </button>
              ))}
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <p className="py-10 text-center text-xs text-fg-muted">
              No hay movimientos con estos filtros.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filteredMovements.slice(0, 10).map((o) => {
                const cleanVar =
                  o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
                    ? ` · ${o.variant_title}`
                    : "";
                return (
                  <Link
                    key={o.id}
                    href="/orders"
                    className="flex items-center justify-between gap-3 py-3 text-xs transition hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">
                        {o.product_name}
                        {cleanVar} ×{o.quantity}
                      </p>
                      <p className="truncate text-[11px] text-fg-muted">
                        {o.email} · {formatDateTime(o.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono font-semibold text-fg">
                        {formatMinorCurrency(o.amount, o.currency)}
                      </p>
                      <p
                        className={`text-[10px] font-medium ${
                          o.status === "paid"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {o.status === "paid"
                          ? o.fulfillment_status === "delivered"
                            ? "Entregado"
                            : o.fulfillment_status === "shipped"
                              ? "Enviado"
                              : "Pagado · Por enviar"
                          : o.status === "refunded"
                            ? "Reembolsado"
                            : o.status}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
