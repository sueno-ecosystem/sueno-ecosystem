"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pin, Plus } from "lucide-react";
import type { Database } from "@galene/shared";
import { createPostAction } from "@/app/actions/content";
import { formatDateTime, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

const TYPE_FILTERS = ["all", "article", "episode", "video"] as const;
const STATUS_FILTERS = ["all", "draft", "scheduled", "published", "archived"] as const;

export function getPostSiteVisibility(
  p: PostRow,
  membershipEnabled = false
): {
  visible: boolean;
  reason: string;
} {
  if (!p.slug?.trim()) return { visible: false, reason: "Falta slug" };
  if (p.status === "draft") return { visible: false, reason: "Borrador" };
  if (p.status === "archived") return { visible: false, reason: "Archivado" };
  if (p.status === "scheduled") return { visible: false, reason: "Programado" };
  if (p.status !== "published") return { visible: false, reason: "No publicado" };
  if (p.published_at && new Date(p.published_at).getTime() > Date.now()) {
    return { visible: false, reason: "Fecha futura" };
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
  openNewOnMount = false,
}: {
  initialPosts: PostRow[];
  likesByPostId: Record<string, number>;
  pillars: PillarRow[];
  canEdit: boolean;
  webBaseUrl?: string;
  membershipEnabled?: boolean;
  openNewOnMount?: boolean;
}) {
  const router = useRouter();
  const [typeFilter, setTypeFilter] = useState<(typeof TYPE_FILTERS)[number]>("all");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [search, setSearch] = useState("");

  const [newOpen, setNewOpen] = useState(openNewOnMount && canEdit);
  const [newType, setNewType] = useState<"article" | "episode" | "video">("article");
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [newPillar, setNewPillar] = useState(pillars[0]?.slug ?? "environment");
  const [newAccess, setNewAccess] = useState<"free" | "members">("free");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const pillarMap = useMemo(() => new Map(pillars.map((p) => [p.slug, p.title])), [pillars]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialPosts.filter((p) => {
      if (typeFilter !== "all" && p.type !== typeFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [initialPosts, typeFilter, statusFilter, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !newTitle.trim()) return;
    setCreating(true);
    setCreateError(null);
    const slug = (slugTouched ? newSlug : slugify(newTitle)).trim();
    const res = await createPostAction({
      type: newType,
      title: newTitle.trim(),
      slug,
      pillar: newPillar || null,
      access: membershipEnabled ? newAccess : "free",
    });
    if (res.error || !res.data) {
      setCreateError(res.error ?? "Failed to create post.");
      setCreating(false);
      return;
    }
    setNewOpen(false);
    router.push(`/posts/${res.data.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Posts &amp; Podcast</h1>
          <p className="text-sm text-fg-muted">
            Articles, podcast episodes, and video posts for Comunidad and /inicio.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New post</span>
          </button>
        )}
      </div>

      {/* Mobile filters */}
      <div className="space-y-2 md:hidden">
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as (typeof TYPE_FILTERS)[number])}
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-sm capitalize text-fg"
          >
            {TYPE_FILTERS.map((t) => (
              <option key={t} value={t}>
                {t === "all" ? "All types" : t}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_FILTERS)[number])}
            className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-sm capitalize text-fg"
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All statuses" : s}
              </option>
            ))}
          </select>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search posts…"
          className="h-11 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg placeholder:text-fg-muted"
        />
      </div>

      {/* Desktop filters */}
      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            {TYPE_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`h-8 rounded-md border px-2.5 text-xs capitalize ${
                  typeFilter === t
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`h-8 rounded-md border px-2.5 text-xs capitalize ${
                  statusFilter === s
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search posts…"
          className="h-8 w-52 rounded-md border border-border bg-bg px-2.5 text-xs text-fg placeholder:text-fg-muted"
        />
      </div>

      {/* Mobile Cards (< 768px) */}
      <div className="space-y-2.5 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg px-4 py-10 text-center text-sm text-fg-muted">
            No posts match the current filters.
          </div>
        ) : (
          filtered.map((p) => {
            const thumb = publicMediaUrl(p.cover_key);
            const vis = getPostSiteVisibility(p, membershipEnabled);
            const liveUrl = `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${p.slug}`;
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
                      alt={p.title}
                      className="h-12 w-16 shrink-0 rounded border border-border object-cover"
                    />
                  ) : (
                    <div className="h-12 w-16 shrink-0 rounded border border-border bg-bg-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex items-center gap-1.5 font-medium text-fg">
                        <span className="truncate">{p.title}</span>
                        {p.pinned_this_week && <Pin className="h-3 w-3 shrink-0 text-accent" />}
                      </p>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="truncate font-mono text-[11px] text-fg-muted">/{p.slug}</p>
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
                  <span className="capitalize">
                    {p.type}
                    {p.type === "episode" && p.episode_number ? ` #${p.episode_number}` : ""}
                  </span>
                  <span>{p.pillar ? pillarMap.get(p.pillar) ?? p.pillar : "—"}</span>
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
          })
        )}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Post</th>
              <th className="px-4 py-2.5 font-medium">Type</th>
              <th className="px-4 py-2.5 font-medium">Pillar</th>
              <th className="px-4 py-2.5 font-medium">Likes</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Visible en el sitio</th>
              <th className="px-4 py-2.5 font-medium">Publish date</th>
              <th className="px-4 py-2.5 text-right font-medium">Sitio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-sm text-fg-muted">
                  No posts match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const thumb = publicMediaUrl(p.cover_key);
                const vis = getPostSiteVisibility(p, membershipEnabled);
                const liveUrl = `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${p.slug}`;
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
                            alt={p.title}
                            className="h-9 w-12 shrink-0 rounded border border-border object-cover"
                          />
                        ) : (
                          <div className="h-9 w-12 shrink-0 rounded border border-border bg-bg-muted" />
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-medium text-fg">{p.title}</p>
                            {p.pinned_this_week && (
                              <span title="Pinned to Esta semana">
                                <Pin className="h-3 w-3 text-accent" />
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-fg-muted">/{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs capitalize text-fg-muted">
                      {p.type}
                      {p.type === "episode" && p.episode_number ? ` #${p.episode_number}` : ""}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {p.pillar ? pillarMap.get(p.pillar) ?? p.pillar : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-fg-muted">
                      {likesByPostId[p.id] ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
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
                          <span>Ver en el sitio</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-fg-muted">—</span>
                      )}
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
            onClick={() => setNewOpen(true)}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            <span>New post</span>
          </button>
        </div>
      )}

      {newOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:px-4"
          onClick={() => setNewOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-bg p-5 shadow-xl md:max-w-lg md:rounded-lg md:p-6"
          >
            <h2 className="text-base font-semibold text-fg">New post</h2>
            <p className="mt-1 text-xs text-fg-muted">
              Create a draft article, podcast episode, or video post.
            </p>
            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Type</label>
                  <select
                    value={newType}
                    onChange={(e) =>
                      setNewType(e.target.value as "article" | "episode" | "video")
                    }
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  >
                    <option value="article">Article</option>
                    <option value="episode">Podcast episode</option>
                    <option value="video">Video post</option>
                  </select>
                </div>
                {membershipEnabled && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-fg">Access</label>
                    <select
                      value={newAccess}
                      onChange={(e) => setNewAccess(e.target.value as "free" | "members")}
                      className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                    >
                      <option value="free">Free</option>
                      <option value="members">Members only</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Title</label>
                <input
                  autoFocus
                  required
                  maxLength={200}
                  value={newTitle}
                  onChange={(e) => {
                    setNewTitle(e.target.value);
                    if (!slugTouched) setNewSlug(slugify(e.target.value));
                  }}
                  placeholder="Why you wake up at 4am"
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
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
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Pillar</label>
                  <select
                    value={newPillar}
                    onChange={(e) => setNewPillar(e.target.value)}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  >
                    <option value="">None</option>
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

            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="h-9 rounded-md border border-border px-4 text-xs font-medium text-fg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg disabled:opacity-60"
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
