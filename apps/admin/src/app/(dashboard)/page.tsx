import Link from "next/link";
import {
  AlertTriangle,
  FileEdit,
  MessageSquare,
  Package,
  PenLine,
  ShoppingBag,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { formatDateTime, formatMinorCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

const QUICK_ACTIONS = [
  {
    title: "Publicar algo",
    desc: "Escribe un artículo o episodio nuevo para la comunidad.",
    href: "/posts/new",
    icon: PenLine,
  },
  {
    title: "Subir video",
    desc: "Sube un video nuevo para la comunidad y la biblioteca en un solo paso.",
    href: "/posts/new?type=video",
    icon: Video,
  },
  {
    title: "Nuevo producto",
    desc: "Crea una pieza en la tienda con fotos, precio y stock.",
    href: "/products?new=1",
    icon: Package,
  },
  {
    title: "Ver pedidos",
    desc: "Revisa las compras recientes y envíos pendientes.",
    href: "/orders",
    icon: ShoppingBag,
  },
  {
    title: "Moderar comentarios",
    desc: "Responde como Galene o revisa reportes de la comunidad.",
    href: "/comments",
    icon: MessageSquare,
  },
] as const;

export default async function DashboardPage() {
  const supabase = await createClient();
  const livemode = getAdminStripeLivemode();

  const [
    { data: unresolvedReports },
    { data: variants },
    { data: storeProducts },
    { data: recentOrders },
    { data: draftPosts },
    { data: draftVideos },
    { data: draftSeries },
  ] = await Promise.all([
    supabase
      .from("comment_reports")
      .select("id, reason, created_at")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("store_product_variants")
      .select("id, product_id, title, is_default, stock, track_inventory, allow_backorder, low_stock_threshold, active")
      .eq("livemode", livemode)
      .eq("active", true)
      .eq("track_inventory", true)
      .limit(300),
    supabase
      .from("store_products")
      .select("id, name")
      .eq("livemode", livemode)
      .limit(100),
    supabase
      .from("store_orders")
      .select("id, product_id, variant_title, email, amount, currency, status, created_at")
      .eq("livemode", livemode)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("posts")
      .select("id, title, title_es, updated_at")
      .eq("status", "draft")
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("videos")
      .select("id, title, title_es, updated_at")
      .eq("status", "draft")
      .order("updated_at", { ascending: false })
      .limit(4),
    supabase
      .from("series")
      .select("id, title, title_es, updated_at")
      .eq("status", "draft")
      .order("updated_at", { ascending: false })
      .limit(3),
  ]);

  const productNameById = new Map((storeProducts ?? []).map((p) => [p.id, p.name]));

  const lowStockItems = (variants ?? [])
    .filter((v) => v.stock <= v.low_stock_threshold)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 5);

  const drafts = [
    ...(draftPosts ?? []).map((p) => ({
      id: `post-${p.id}`,
      label: p.title_es || p.title,
      kind: "Publicación",
      href: `/posts/${p.id}`,
    })),
    ...(draftVideos ?? []).map((v) => ({
      id: `video-${v.id}`,
      label: v.title_es || v.title,
      kind: "Video",
      href: `/videos/${v.id}`,
    })),
    ...(draftSeries ?? []).map((s) => ({
      id: `series-${s.id}`,
      label: s.title_es || s.title,
      kind: "Serie",
      href: "/videos",
    })),
  ].slice(0, 6);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          ¿Qué quieres hacer hoy?
        </h1>
        <p className="mt-1 text-sm text-fg-muted">
          Elige una acción rápida o revisa lo que necesita tu atención.
        </p>
      </div>

      {/* 5 big quick actions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex min-h-[118px] flex-col justify-between rounded-xl border border-border bg-bg p-4 transition hover:border-accent hover:bg-bg-subtle"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Icon className="h-4 w-4" />
              </div>
              <div className="mt-3">
                <p className="text-sm font-semibold text-fg group-hover:text-accent">
                  {action.title}
                </p>
                <p className="mt-0.5 text-xs leading-snug text-fg-muted">
                  {action.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 4 small status cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Comentarios pendientes */}
        <section className="rounded-xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <MessageSquare className="h-4 w-4 text-accent" />
              <span>Comentarios pendientes</span>
            </h2>
            <Link href="/comments" className="text-xs text-accent hover:underline">
              Ver todos
            </Link>
          </div>
          {(unresolvedReports ?? []).length === 0 ? (
            <p className="mt-3 text-xs text-fg-muted">
              Todo al día. No hay reportes sin resolver en la comunidad.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {(unresolvedReports ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <span className="truncate text-fg">{r.reason}</span>
                  <span className="shrink-0 text-[11px] text-fg-muted">
                    {formatDateTime(r.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 2. Bajo stock */}
        <section className="rounded-xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span>Bajo stock</span>
            </h2>
            <Link href="/products" className="text-xs text-accent hover:underline">
              Ir a productos
            </Link>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="mt-3 text-xs text-fg-muted">
              Todos tus productos con inventario tienen unidades suficientes.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {lowStockItems.map((v) => {
                const prodName = productNameById.get(v.product_id) ?? "Producto";
                const variantLabel =
                  !v.is_default && v.title.trim().toLowerCase() !== "default"
                    ? ` · ${v.title}`
                    : "";
                return (
                  <li key={v.id} className="py-2 text-xs">
                    <Link
                      href={`/products/${v.product_id}`}
                      className="flex items-center justify-between gap-2 hover:text-accent"
                    >
                      <span className="truncate font-medium text-fg">
                        {prodName}
                        {variantLabel}
                      </span>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium ${
                          v.stock < 0
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                            : v.stock === 0
                              ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
                              : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {v.stock < 0
                          ? `${Math.abs(v.stock)} pendientes`
                          : v.stock === 0
                            ? "Agotado"
                            : `Quedan ${v.stock}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 3. Últimos pedidos */}
        <section className="rounded-xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <ShoppingBag className="h-4 w-4 text-accent" />
              <span>Últimos pedidos</span>
            </h2>
            <Link href="/orders" className="text-xs text-accent hover:underline">
              Ver pedidos
            </Link>
          </div>
          {(recentOrders ?? []).length === 0 ? (
            <p className="mt-3 text-xs text-fg-muted">
              Aún no hay pedidos registrados. Cuando alguien compre en la tienda aparecerá aquí.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {(recentOrders ?? []).map((o) => {
                const prodName = (o.product_id ? productNameById.get(o.product_id) : null) ?? "Producto";
                const varLabel =
                  o.variant_title && o.variant_title.trim().toLowerCase() !== "default"
                    ? ` (${o.variant_title})`
                    : "";
                return (
                  <li key={o.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-fg">
                        {prodName}
                        {varLabel}
                      </p>
                      <p className="truncate text-[11px] text-fg-muted">
                        {o.email} · {formatDateTime(o.created_at)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-fg">
                      {formatMinorCurrency(o.amount, o.currency)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 4. Borradores */}
        <section className="rounded-xl border border-border bg-bg p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-fg">
              <FileEdit className="h-4 w-4 text-accent" />
              <span>Borradores</span>
            </h2>
            <Link href="/posts" className="text-xs text-accent hover:underline">
              Ir a contenido
            </Link>
          </div>
          {drafts.length === 0 ? (
            <p className="mt-3 text-xs text-fg-muted">
              No tienes borradores pendientes. Usa &ldquo;Publicar algo&rdquo; o &ldquo;Subir
              video&rdquo; para empezar uno nuevo.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {drafts.map((d) => (
                <li key={d.id} className="py-2 text-xs">
                  <Link
                    href={d.href}
                    className="flex items-center justify-between gap-2 hover:text-accent"
                  >
                    <span className="truncate font-medium text-fg">{d.label}</span>
                    <span className="shrink-0 rounded border border-border bg-bg-subtle px-2 py-0.5 text-[11px] text-fg-muted">
                      {d.kind}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
