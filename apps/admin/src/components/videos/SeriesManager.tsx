"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type SeriesRow = Database["public"]["Tables"]["series"]["Row"];
type SeriesItemRow = Database["public"]["Tables"]["series_items"]["Row"];
type VideoRow = Database["public"]["Tables"]["videos"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

export function SeriesManager({
  initialSeries,
  initialItems,
  videos,
  pillars,
  role,
}: {
  initialSeries: SeriesRow[];
  initialItems: SeriesItemRow[];
  videos: VideoRow[];
  pillars: PillarRow[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [seriesList, setSeriesList] = useState<SeriesRow[]>(initialSeries);
  const [items, setItems] = useState<SeriesItemRow[]>(initialItems);
  const [expandedId, setExpandedId] = useState<string | null>(initialSeries[0]?.id ?? null);
  const [newOpen, setNewOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [titleEs, setTitleEs] = useState("");
  const [pillar, setPillar] = useState(pillars[0]?.slug ?? "environment");
  const [descEs, setDescEs] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SeriesRow | null>(null);
  const [addVideoBySeries, setAddVideoBySeries] = useState<Record<string, string>>({});

  const videoMap = new Map(videos.map((v) => [v.id, v]));
  const assignedVideoIds = new Set(items.map((it) => it.video_id));
  const unassignedVideos = videos.filter((v) => !assignedVideoIds.has(v.id));

  async function handleCreateSeries(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !title.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    const slug = slugify(titleEs || title) || `serie-${Date.now()}`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("series")
      .insert({
        slug,
        title: title.trim(),
        title_es: titleEs.trim() || null,
        description_es: descEs.trim() || null,
        pillar,
        status: "draft",
        position: seriesList.length,
      })
      .select("*")
      .single();

    setBusy(false);
    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo crear la serie.");
      return;
    }
    setSeriesList((prev) => [...prev, data]);
    setExpandedId(data.id);
    setTitle("");
    setTitleEs("");
    setDescEs("");
    setNewOpen(false);
    setToast(`Serie "${data.title_es || data.title}" creada en borrador.`);
    router.refresh();
  }

  async function updateSeries(id: string, patch: Partial<SeriesRow>) {
    if (!canEdit) return;
    setErrorMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("series")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo actualizar la serie.");
      return;
    }
    setSeriesList((prev) => prev.map((s) => (s.id === id ? data : s)));
    setToast("Serie actualizada.");
    router.refresh();
  }

  async function moveSeries(idx: number, dir: -1 | 1) {
    if (!canEdit) return;
    const target = idx + dir;
    if (target < 0 || target >= seriesList.length) return;
    const next = [...seriesList];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    const reindexed = next.map((s, i) => ({ ...s, position: i }));
    setSeriesList(reindexed);
    const supabase = createClient();
    await Promise.all(
      reindexed.map((s) => supabase.from("series").update({ position: s.position }).eq("id", s.id))
    );
    router.refresh();
  }

  async function addVideoToSeries(seriesId: string) {
    if (!canEdit) return;
    const videoId = addVideoBySeries[seriesId];
    if (!videoId) return;
    setErrorMsg(null);
    const current = items
      .filter((it) => it.series_id === seriesId)
      .sort((a, b) => a.position - b.position);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("series_items")
      .insert({ series_id: seriesId, video_id: videoId, position: current.length })
      .select("*")
      .single();
    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo agregar el video a la serie.");
      return;
    }
    setItems((prev) => [...prev, data]);
    setAddVideoBySeries((prev) => ({ ...prev, [seriesId]: "" }));
    setToast("Lección agregada a la serie.");
    router.refresh();
  }

  async function removeVideoFromSeries(seriesId: string, videoId: string) {
    if (!canEdit) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("series_items")
      .delete()
      .eq("series_id", seriesId)
      .eq("video_id", videoId);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    const remaining = items
      .filter((it) => !(it.series_id === seriesId && it.video_id === videoId))
      .map((it) => it);
    const seriesItems = remaining
      .filter((it) => it.series_id === seriesId)
      .sort((a, b) => a.position - b.position)
      .map((it, i) => ({ ...it, position: i }));
    const others = remaining.filter((it) => it.series_id !== seriesId);
    setItems([...others, ...seriesItems]);
    await Promise.all(
      seriesItems.map((it) =>
        supabase
          .from("series_items")
          .update({ position: it.position })
          .eq("series_id", it.series_id)
          .eq("video_id", it.video_id)
      )
    );
    router.refresh();
  }

  async function moveLesson(seriesId: string, idx: number, dir: -1 | 1) {
    if (!canEdit) return;
    const seriesItems = items
      .filter((it) => it.series_id === seriesId)
      .sort((a, b) => a.position - b.position);
    const target = idx + dir;
    if (target < 0 || target >= seriesItems.length) return;
    const next = [...seriesItems];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    const reindexed = next.map((it, i) => ({ ...it, position: i }));
    const others = items.filter((it) => it.series_id !== seriesId);
    setItems([...others, ...reindexed]);
    const supabase = createClient();
    await Promise.all(
      reindexed.map((it) =>
        supabase
          .from("series_items")
          .update({ position: it.position })
          .eq("series_id", it.series_id)
          .eq("video_id", it.video_id)
      )
    );
    router.refresh();
  }

  async function handleDeleteSeries() {
    if (!isOwner || !deleteTarget) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from("series").delete().eq("id", deleteTarget.id);
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      setDeleteTarget(null);
      return;
    }
    setSeriesList((prev) => prev.filter((s) => s.id !== deleteTarget.id));
    setItems((prev) => prev.filter((it) => it.series_id !== deleteTarget.id));
    setToast(`Serie "${deleteTarget.title_es || deleteTarget.title}" eliminada.`);
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <section className="space-y-3 rounded-lg border border-border bg-bg p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-fg">Series (Aprende)</h2>
          <p className="text-xs text-fg-muted">
            Agrupa lecciones en orden. En Aprende cada video muestra &ldquo;Lección n de N&rdquo;.
            Cada video pertenece como máximo a una serie.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setNewOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nueva serie</span>
          </button>
        )}
      </div>

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {newOpen && canEdit && (
        <form
          onSubmit={(e) => void handleCreateSeries(e)}
          className="space-y-3 rounded-md border border-border bg-bg-subtle p-3"
        >
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Título (ES)</label>
              <input
                required
                value={titleEs}
                onChange={(e) => {
                  setTitleEs(e.target.value);
                  if (!title) setTitle(e.target.value);
                }}
                placeholder="Entiende tus despertares"
                className="min-h-[40px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Título (EN)</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Understanding 4am awakenings"
                className="min-h-[40px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Tema (pilar)</label>
              <select
                value={pillar}
                onChange={(e) => setPillar(e.target.value)}
                className="min-h-[40px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
              >
                {pillars.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title_es || p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Descripción (ES)</label>
            <textarea
              rows={2}
              value={descEs}
              onChange={(e) => setDescEs(e.target.value)}
              className="w-full rounded-md border border-border bg-bg px-3 py-2 text-base text-fg md:text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[38px] rounded-md bg-accent px-4 text-xs font-medium text-accent-fg disabled:opacity-50"
            >
              Crear serie
            </button>
            <button
              type="button"
              onClick={() => setNewOpen(false)}
              className="min-h-[38px] rounded-md border border-border px-3 text-xs text-fg-muted"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {seriesList.length === 0 ? (
        <p className="py-4 text-center text-xs text-fg-muted">
          Aún no hay series creadas. Los videos sin serie aparecen sueltos en Aprende.
        </p>
      ) : (
        <div className="space-y-2.5">
          {seriesList.map((s, idx) => {
            const lessons = items
              .filter((it) => it.series_id === s.id)
              .sort((a, b) => a.position - b.position);
            const isOpen = expandedId === s.id;
            const cover = publicMediaUrl(s.cover_key);

            return (
              <div key={s.id} className="rounded-md border border-border bg-bg-subtle/40">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : s.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {cover ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={cover}
                        alt={s.title_es || s.title}
                        className="h-10 w-14 shrink-0 rounded border border-border object-cover"
                      />
                    ) : (
                      <div className="h-10 w-14 shrink-0 rounded border border-border bg-bg-muted" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-fg">
                        {s.title_es || s.title}
                      </p>
                      <p className="text-[11px] text-fg-muted">
                        /{s.slug} · {lessons.length} lección{lessons.length === 1 ? "" : "es"}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={s.status} />
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void moveSeries(idx, -1)}
                          className="rounded border border-border p-1.5 text-fg-muted hover:text-fg disabled:opacity-30"
                          aria-label="Subir serie"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === seriesList.length - 1}
                          onClick={() => void moveSeries(idx, 1)}
                          className="rounded border border-border p-1.5 text-fg-muted hover:text-fg disabled:opacity-30"
                          aria-label="Bajar serie"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="rounded border border-border p-1.5 text-fg-muted hover:border-red-500/40 hover:text-red-500"
                        aria-label="Eliminar serie"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-4 border-t border-border p-3">
                    {canEdit && (
                      <div className="grid gap-3 md:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs text-fg-muted">Estado</label>
                          <select
                            value={s.status}
                            onChange={(e) =>
                              void updateSeries(s.id, { status: e.target.value })
                            }
                            className="min-h-[40px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
                          >
                            <option value="draft">Borrador</option>
                            <option value="published">Publicado</option>
                            <option value="archived">Archivado</option>
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <MediaUploadField
                            label="Portada de serie"
                            hint="JPG, PNG o WebP (máx. 5 MB)"
                            kind="series_cover"
                            entityId={s.id}
                            currentKey={s.cover_key}
                            accept="image/jpeg,image/png,image/webp"
                            onUploaded={(res) => void updateSeries(s.id, { cover_key: res.key })}
                          />
                        </div>
                      </div>
                    )}

                    {/* Ordered lessons */}
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-fg">
                        Lecciones ({lessons.length})
                      </p>
                      {lessons.length === 0 ? (
                        <p className="text-xs text-fg-muted">
                          Agrega videos a esta serie para definir el orden.
                        </p>
                      ) : (
                        <ol className="space-y-1.5">
                          {lessons.map((it, lIdx) => {
                            const vid = videoMap.get(it.video_id);
                            return (
                              <li
                                key={it.video_id}
                                className="flex items-center justify-between gap-2 rounded border border-border bg-bg px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="mr-2 font-mono text-[11px] text-accent">
                                    Lección {lIdx + 1} de {lessons.length}
                                  </span>
                                  <span className="font-medium text-fg">
                                    {vid ? vid.title_es || vid.title : it.video_id}
                                  </span>
                                </div>
                                {canEdit && (
                                  <div className="flex shrink-0 items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={lIdx === 0}
                                      onClick={() => void moveLesson(s.id, lIdx, -1)}
                                      className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                                      aria-label="Subir lección"
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={lIdx === lessons.length - 1}
                                      onClick={() => void moveLesson(s.id, lIdx, 1)}
                                      className="rounded border border-border p-1 text-fg-muted hover:text-fg disabled:opacity-30"
                                      aria-label="Bajar lección"
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void removeVideoFromSeries(s.id, it.video_id)
                                      }
                                      className="rounded border border-border p-1 text-fg-muted hover:text-red-500"
                                      aria-label="Quitar de la serie"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      {canEdit && unassignedVideos.length > 0 && (
                        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                          <select
                            value={addVideoBySeries[s.id] ?? ""}
                            onChange={(e) =>
                              setAddVideoBySeries((prev) => ({
                                ...prev,
                                [s.id]: e.target.value,
                              }))
                            }
                            className="min-h-[40px] flex-1 rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
                          >
                            <option value="">Seleccionar video disponible…</option>
                            {unassignedVideos.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.title_es || v.title} ({v.status})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!addVideoBySeries[s.id]}
                            onClick={() => void addVideoToSeries(s.id)}
                            className="min-h-[40px] shrink-0 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg disabled:opacity-40"
                          >
                            + Agregar lección
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`¿Eliminar serie "${deleteTarget?.title_es || deleteTarget?.title || ""}"?`}
        description="Los videos no se borran; simplemente dejarán de pertenecer a esta serie."
        confirmLabel="Eliminar serie"
        destructive
        loading={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteSeries()}
      />
    </section>
  );
}
