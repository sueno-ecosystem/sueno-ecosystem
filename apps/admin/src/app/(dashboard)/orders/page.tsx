import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { formatDateTime, formatMinorCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_ES: Record<string, string> = {
  paid: "Pagado",
  refunded: "Reembolsado",
  disputed: "En disputa",
  canceled: "Cancelado",
};

export default async function OrdersPage() {
  const [supabase, session] = await Promise.all([createClient(), getAdminSession()]);
  const livemode = getAdminStripeLivemode();
  const isOwner = session.status === "ok" && session.role === "owner";

  const [{ data: orders }, { data: products }] = await Promise.all([
    supabase
      .from("store_orders")
      .select(
        "id, product_id, variant_title, email, quantity, amount, currency, status, needs_manual_review, review_reason, created_at"
      )
      .eq("livemode", livemode)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("store_products").select("id, name").eq("livemode", livemode).limit(100),
  ]);

  const productNameById = new Map((products ?? []).map((p) => [p.id, p.name]));
  const list = orders ?? [];
  const reviewCount = list.filter((o) => o.needs_manual_review).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Pedidos</h1>
          <p className="text-sm text-fg-muted">
            Compras realizadas en la tienda. Revisa qué se pidió, la cantidad y si requiere atención.
          </p>
        </div>
        {isOwner && (
          <Link
            href="/revenue/presales"
            className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
          >
            Ver preventas y reembolsos
          </Link>
        )}
      </div>

      {reviewCount > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          Hay {reviewCount} pedido{reviewCount === 1 ? "" : "s"} marcado
          {reviewCount === 1 ? "" : "s"} para revisión manual (por ejemplo, compra sobre pedido o sin
          stock).
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border border-border bg-bg p-10 text-center">
          <p className="text-sm font-medium text-fg">Todavía no hay pedidos</p>
          <p className="mt-1 text-xs text-fg-muted">
            Cuando alguien compre un producto en la tienda, el pedido aparecerá aquí automáticamente.
          </p>
          <Link
            href="/products"
            className="mt-4 inline-flex min-h-[40px] items-center rounded-md bg-accent px-4 text-xs font-medium text-accent-fg"
          >
            Ver productos de la tienda
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {list.map((o) => {
              const prodName = (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto";
              const variant =
                o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
                  ? o.variant_title
                  : null;
              return (
                <div key={o.id} className="rounded-lg border border-border bg-bg p-3.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-fg">
                        {prodName}
                        {variant ? ` · ${variant}` : ""}
                      </p>
                      <p className="truncate text-[11px] text-fg-muted">{o.email}</p>
                    </div>
                    <span className="shrink-0 font-mono font-medium text-fg">
                      {formatMinorCurrency(o.amount, o.currency)}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-[11px] text-fg-muted">
                    <span>Cantidad: {o.quantity}</span>
                    <span>{STATUS_ES[o.status] ?? o.status}</span>
                    <span>{formatDateTime(o.created_at)}</span>
                  </div>
                  {o.needs_manual_review && (
                    <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-700 dark:text-amber-300">
                      Requiere revisión manual
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Producto</th>
                  <th className="px-4 py-2.5 font-medium">Comprador</th>
                  <th className="px-4 py-2.5 font-medium">Cantidad</th>
                  <th className="px-4 py-2.5 font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Estado</th>
                  <th className="px-4 py-2.5 font-medium">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {list.map((o) => {
                  const prodName = (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto";
                  const variant =
                    o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
                      ? o.variant_title
                      : null;
                  return (
                    <tr key={o.id} className="hover:bg-bg-subtle">
                      <td className="px-4 py-3 font-medium text-fg">
                        {prodName}
                        {variant && (
                          <span className="ml-1.5 font-normal text-fg-muted">· {variant}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-fg-muted">{o.email}</td>
                      <td className="px-4 py-3 text-fg-muted">{o.quantity}</td>
                      <td className="px-4 py-3 font-mono text-fg">
                        {formatMinorCurrency(o.amount, o.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium ${
                            o.needs_manual_review
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              : o.status === "paid"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                : "border-border bg-bg-subtle text-fg-muted"
                          }`}
                        >
                          {o.needs_manual_review
                            ? "Revisar"
                            : STATUS_ES[o.status] ?? o.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-fg-muted">
                        {formatDateTime(o.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
