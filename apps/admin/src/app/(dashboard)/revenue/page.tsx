import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getMembershipEnabled } from "@/lib/settings";
import { formatDateTime, formatMinorCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

function formatCurrencyTotals(totals: Map<string, number>): string {
  const entries = Array.from(totals.entries()).filter(([, amt]) => amt > 0);
  if (entries.length === 0) return "$0";
  return entries.map(([cur, amt]) => formatMinorCurrency(amt, cur)).join(" · ");
}

export default async function RevenueOverviewPage() {
  const [supabase, session, membershipEnabled] = await Promise.all([
    createClient(),
    getAdminSession(),
    getMembershipEnabled(),
  ]);
  if (session.status !== "ok" || session.role !== "owner") {
    redirect("/");
  }

  const livemode = getAdminStripeLivemode();

  const [
    { data: storeOrders },
    { data: storeProducts },
    { data: subscriptions },
    { data: presales },
  ] = await Promise.all([
    supabase
      .from("store_orders")
      .select("id, product_id, variant_title, email, quantity, amount, currency, status, return_status, created_at")
      .eq("livemode", livemode)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("store_products").select("id, name").eq("livemode", livemode).limit(200),
    supabase
      .from("subscriptions")
      .select("user_id, status, cancel_at_period_end"),
    supabase.from("presales").select("stripe_session_id, amount_cents, claimed_at"),
  ]);

  const orders = storeOrders ?? [];
  const productNameById = new Map((storeProducts ?? []).map((p) => [p.id, p.name]));
  const subs = subscriptions ?? [];
  const sales = presales ?? [];

  const thirtyDaysAgo = new Date().getTime() - 30 * 24 * 60 * 60 * 1000;

  const grossByCurrency = new Map<string, number>();
  const last30ByCurrency = new Map<string, number>();
  const refundedByCurrency = new Map<string, number>();

  let paidOrdersCount = 0;
  let last30Count = 0;
  let refundedCount = 0;

  // Top products aggregation
  const byProduct = new Map<
    string,
    { id: string; name: string; units: number; revenueByCur: Map<string, number> }
  >();

  for (const o of orders) {
    const cur = o.currency.toLowerCase();
    if (o.status === "paid") {
      paidOrdersCount += 1;
      grossByCurrency.set(cur, (grossByCurrency.get(cur) ?? 0) + o.amount);

      if (new Date(o.created_at).getTime() >= thirtyDaysAgo) {
        last30Count += 1;
        last30ByCurrency.set(cur, (last30ByCurrency.get(cur) ?? 0) + o.amount);
      }

      const pid = o.product_id ?? "unknown";
      const pname = (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto";
      const entry = byProduct.get(pid) ?? {
        id: pid,
        name: pname,
        units: 0,
        revenueByCur: new Map<string, number>(),
      };
      entry.units += o.quantity;
      entry.revenueByCur.set(cur, (entry.revenueByCur.get(cur) ?? 0) + o.amount);
      byProduct.set(pid, entry);
    } else if (o.status === "refunded" || o.status === "disputed") {
      refundedCount += 1;
      refundedByCurrency.set(cur, (refundedByCurrency.get(cur) ?? 0) + o.amount);
    }
  }

  const topProducts = Array.from(byProduct.values())
    .sort((a, b) => b.units - a.units)
    .slice(0, 6);

  const activeMembers = subs.filter(
    (s) => s.status === "active" || s.status === "trialing"
  ).length;
  const presaleTotalCents = sales.reduce((acc, p) => acc + p.amount_cents, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Ingresos</h1>
          <p className="text-sm text-fg-muted">
            Resumen en vivo de ventas de la tienda, preventas y reembolsos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/orders"
            className="inline-flex min-h-[36px] items-center rounded-md border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
          >
            Ver pedidos
          </Link>
          <Link
            href="/revenue/presales"
            className="inline-flex min-h-[36px] items-center rounded-md border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
          >
            Preventas ({sales.length})
          </Link>
          {membershipEnabled && (
            <Link
              href="/revenue/members"
              className="inline-flex min-h-[36px] items-center rounded-md border border-border bg-bg-subtle px-3 font-medium text-fg hover:border-accent"
            >
              Miembros ({activeMembers})
            </Link>
          )}
        </div>
      </div>

      {/* Galene KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-muted">
            Ventas netas tienda
          </p>
          <p className="mt-2 font-serif text-2xl text-fg">
            {formatCurrencyTotals(grossByCurrency)}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {paidOrdersCount} {paidOrdersCount === 1 ? "pedido pagado" : "pedidos pagados"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-muted">
            Últimos 30 días
          </p>
          <p className="mt-2 font-serif text-2xl text-accent">
            {formatCurrencyTotals(last30ByCurrency)}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {last30Count} {last30Count === 1 ? "compra reciente" : "compras recientes"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-muted">
            Preventas
          </p>
          <p className="mt-2 font-serif text-2xl text-fg">
            {formatMinorCurrency(presaleTotalCents, "usd")}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {sales.length} {sales.length === 1 ? "miembro fundador" : "miembros fundadores"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-fg-muted">
            Reembolsos / disputas
          </p>
          <p className="mt-2 font-serif text-2xl text-fg">
            {formatCurrencyTotals(refundedByCurrency)}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {refundedCount} {refundedCount === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
      </div>

      {/* 2-column breakdown: Top Products + Recent Sales */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top Products */}
        <div className="space-y-3 rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">Productos más vendidos</h2>
            <Link href="/products" className="text-xs text-accent hover:underline">
              Ver catálogo
            </Link>
          </div>

          {topProducts.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-muted">
              Cuando lleguen las primeras ventas de la tienda, verás aquí tus productos líderes.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {topProducts.map((tp) => (
                <div
                  key={tp.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    {tp.id !== "unknown" ? (
                      <Link
                        href={`/products/${tp.id}`}
                        className="font-medium text-fg hover:text-accent hover:underline"
                      >
                        {tp.name}
                      </Link>
                    ) : (
                      <p className="font-medium text-fg">{tp.name}</p>
                    )}
                    <p className="text-[11px] text-fg-muted">
                      {tp.units} {tp.units === 1 ? "unidad vendida" : "unidades vendidas"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-fg">
                    {formatCurrencyTotals(tp.revenueByCur)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Sales */}
        <div className="space-y-3 rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">Últimos movimientos</h2>
            <Link href="/orders" className="text-xs text-accent hover:underline">
              Ver todos
            </Link>
          </div>

          {orders.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-muted">
              Aún no se han registrado ventas en la tienda.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {orders.slice(0, 8).map((o) => {
                const prodName =
                  (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto";
                return (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">
                        {prodName} ×{o.quantity}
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
                        className={`text-[10px] ${
                          o.status === "paid"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-fg-muted"
                        }`}
                      >
                        {o.status === "paid"
                          ? "Pagado"
                          : o.status === "refunded"
                            ? "Reembolsado"
                            : o.status}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
