"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pin, Plus } from "lucide-react";
import type { Database } from "@galene/shared";
import { formatDateTime, publicMediaUrl } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

const TYPE_FILTERS = ["all", "article", "episode", "video"] as const;
const STATUS_FILTERS = ["all", "draft", "scheduled", "published", "archived"] as const;

const TYPE_LABELS: Record<(typeof TYPE_FILTERS)[number], string> = {
  all: "Todos los tipos",
  article: "Artículo",
  episode: "Podcast",
  video: "Video",
};

const STATUS_LABELS: Record<(typeof STATUS_FILTERS)[number], string> = {
  all: "Todos los estados",
  draft: "Borrador",
  scheduled: "Programado",
  published: "Publicado",
  archived: "Archivado",
};

export function getPostSiteVisibility(
  p: PostRow,
  membershipEnabled = false
): {
  visible: boolean;
  reason: string;
} {
  if (!p.slug?.trim()) return { visible: false, reason: "Falta enlace" };
  if (p.status === "draft") return { visible: false, reason: "Borrador" };
  if (p.status === "archived") return { visible: false, reason: "Archivado" };
  if (p.status === "scheduled") return { visible: false, reason: "Programado" };
  if (p.status !== "published") return { visible: false, reason: "No publicado" };
  if (p.published_at && new Date(p.published_at).getTime() > Date.now()) {
    return { visible: false, reason: "Programado" };
  }
  if (membershipEnabled && p.access === "members") {
    return { visible: true, reason: "Sí (solo miembros)" };
  }
  return { visible: true, reason: "Sí (público)" };
}

export function PostsTable({
  initialPosts,
  likesByPostId,
  pillars,
  canEdit,
  webBaseUrl = "https://galenerituals.com",
  membershipEnabled = false,
  initialTypeFilter = "all",
}: {
  initialPosts: PostRow[];
  likesByPostId: Record<string, number>;
  pillars: PillarRow[];
  canEdit: boolean;
  webBaseUrl?: string;
  membershipEnabled?: boolean;
  initialTypeFilter?: (typeof TYPE_FILTERS)[number];
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const [typeFilter, setTypeFilter] =
    useState<(typeof TYPE_FILTERS)[number]>(initialTypeFilter);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [search, setSearch] = useState("");

  const typeCounts = useMemo(() => {
    const counts = { all: initialPosts.length, article: 0, episode: 0, video: 0 };
    for (const p of initialPosts) {
      if (p.type === "article") counts.article += 1;
      else if (p.type === "episode") counts.episode += 1;
      else if (p.type === "video") counts.video += 1;
    }
    return counts;
  }, [initialPosts]);

  const pillarMap = useMemo(
    () => new Map(pillars.map((p) => [p.slug, p.title_es || p.title])),
    [pillars]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPosts.filter((p) => {
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      const displayTitle = (p.title_es || p.title).toLowerCase();
      if (q && !displayTitle.includes(q) && !p.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [initialPosts, typeFilter, statusFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Publicaciones</h1>
          <p className="text-sm text-fg-muted">
            Artículos, podcast y videos para la comunidad. Filtra por tipo o haz clic en cualquiera
            para editarlo.
          </p>
        </div>
        {canEdit && (
          <Link
            href="/posts/new"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nueva publicación</span>
          </Link>
        )}
      </div>

      {/* Mobile filters */}
      <div className="space-y-2 md:hidden">
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filtrar por tipo"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as (typeof TYPE_FILTERS)[number])}
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-base text-fg"
          >
            {TYPE_FILTERS.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as (typeof STATUS_FILTERS)[number])
            }
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-base text-fg"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar publicaciones…"
          className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg placeholder:text-fg-muted"
        />
      </div>

      {/* Desktop filters */}
      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
            {TYPE_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded px-2.5 py-1 transition ${
                  typeFilter === t
                    ? "bg-bg font-medium text-fg shadow-sm"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {t === "all" ? "Todos" : TYPE_LABELS[t]}{" "}
                <span className="opacity-60">({typeCounts[t]})</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded px-2.5 py-1 transition ${
                  statusFilter === s
                    ? "bg-bg font-medium text-fg shadow-sm"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {s === "all" ? "Todos" : STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar publicaciones…"
          className="h-8 w-52 rounded-md border border-border bg-bg px-2.5 text-xs text-fg placeholder:text-fg-muted"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-border bg-bg px-4 py-12 text-center">
          <p className="text-sm font-medium text-fg">
            {initialPosts.length === 0
              ? "Aún no hay publicaciones"
              : "No hay publicaciones con estos filtros"}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {initialPosts.length === 0
              ? "Escribe tu primer artículo o episodio para compartir con la comunidad."
              : "Prueba quitando un filtro o buscando con otra palabra."}
          </p>
          {canEdit && initialPosts.length === 0 && (
            <Link
              href="/posts/new"
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Crear primera publicación</span>
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Cards (< 768px) */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((p) => {
              const thumb = publicMediaUrl(p.cover_key);
              const vis = getPostSiteVisibility(p, membershipEnabled);
              const liveUrl = `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${p.slug}`;
              const displayTitle = p.title_es || p.title;
              return (
                <div
                  key={`card-${p.id}`}
                  onClick={() => router.push(`/posts/${p.id}`)}
                  className="cursor-pointer rounded-lg border border-border bg-bg p-3.5 active:bg-bg-subtle"
                >
                  <div className="flex items-start gap-3">
                    {thumb ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumb}
                        alt={displayTitle}
                        className="h-12 w-16 shrink-0 rounded border border-border object-cover"
                      />
                    ) : (
                      <div className="h-12 w-16 shrink-0 rounded border border-border bg-bg-muted" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-medium text-fg">
                          <span className="truncate">{displayTitle}</span>
                          {p.pinned_this_week && (
                            <Pin className="h-3 w-3 shrink-0 text-accent" />
                          )}
                        </p>
                        <StatusBadge status={p.status} />
                      </div>
                      <p
                        className={`mt-1 text-[11px] ${
                          vis.visible
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-fg-muted"
                        }`}
                      >
                        Visible en el sitio: {vis.visible ? vis.reason : `No · ${vis.reason}`}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs text-fg-muted">
                    <span>
                      {TYPE_LABELS[p.type as keyof typeof TYPE_LABELS] ?? p.type}
                      {p.type === "episode" && p.episode_number ? ` #${p.episode_number}` : ""}
                    </span>
                    <span>{p.pillar ? pillarMap.get(p.pillar) ?? p.pillar : "Sin tema"}</span>
                    <span className="font-mono">♡ {likesByPostId[p.id] ?? 0}</span>
                    {vis.visible && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        <span>Ver en el sitio</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Publicación</th>
                  <th className="px-4 py-2.5 font-medium">Tipo</th>
                  <th className="px-4 py-2.5 font-medium">Tema</th>
                  <th className="px-4 py-2.5 font-medium">Me gusta</th>
                  <th className="px-4 py-2.5 font-medium">Visible en el sitio</th>
                  <th className="px-4 py-2.5 font-medium">Fecha</th>
                  <th className="px-4 py-2.5 text-right font-medium">Sitio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => {
                  const thumb = publicMediaUrl(p.cover_key);
                  const vis = getPostSiteVisibility(p, membershipEnabled);
                  const liveUrl = `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${p.slug}`;
                  const displayTitle = p.title_es || p.title;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => router.push(`/posts/${p.id}`)}
                      className="cursor-pointer hover:bg-bg-subtle"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={thumb}
                              alt={displayTitle}
                              className="h-9 w-12 shrink-0 rounded border border-border object-cover"
                            />
                          ) : (
                            <div className="h-9 w-12 shrink-0 rounded border border-border bg-bg-muted" />
                          )}
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-fg">{displayTitle}</p>
                            {p.pinned_this_week && (
                              <span title="Destacado en Esta semana">
                                <Pin className="h-3 w-3 text-accent" />
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        {TYPE_LABELS[p.type as keyof typeof TYPE_LABELS] ?? p.type}
                        {p.type === "episode" && p.episode_number ? ` #${p.episode_number}` : ""}
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        {p.pillar ? pillarMap.get(p.pillar) ?? p.pillar : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-fg-muted">
                        {likesByPostId[p.id] ?? 0}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${
                            vis.visible
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "border-border bg-bg-subtle text-fg-muted"
                          }`}
                        >
                          {vis.visible ? vis.reason : `No · ${vis.reason}`}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-fg-muted">
                        {formatDateTime(p.published_at)}
                      </td>
                      <td
                        className="px-4 py-3 text-right text-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {vis.visible ? (
                          <a
                            href={liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-fg-muted hover:text-fg"
                          >
                            <span>Ver</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-fg-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {canEdit && (
        <div className="admin-mobile-bar">
          <Link
            href="/posts/new"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva publicación</span>
          </Link>
        </div>
      )}
    </div>
  );
}
