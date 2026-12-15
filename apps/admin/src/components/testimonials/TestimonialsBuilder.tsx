"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  ImageOff,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { publicMediaUrl } from "@/lib/format";
import {
  createTestimonialAction,
  deleteTestimonialAction,
  reorderTestimonialsAction,
  updateTestimonialAction,
} from "@/app/actions/testimonials";
import { MediaUploadField } from "@/components/MediaUploadField";
import { AdminPreviewModal } from "@/components/AdminPreviewModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type TestimonialRow = Database["public"]["Tables"]["testimonials"]["Row"];
type ToneKey = "noche" | "bruma" | "alba" | "piedra" | "pizarra";
type StatusKey = "draft" | "published" | "archived";

const TONES: Record<
  ToneKey,
  { label: string; bg: string; swatch: string }
> = {
  noche: {
    label: "Noche",
    bg: "radial-gradient(ellipse at 40% 28%, #5A6B7E, #1F2340 78%)",
    swatch: "#1F2340",
  },
  bruma: {
    label: "Bruma",
    bg: "radial-gradient(ellipse at 50% 25%, #8796A8, #3D4A63 58%, #1F2340 100%)",
    swatch: "#3D4A63",
  },
  alba: {
    label: "Alba",
    bg: "radial-gradient(ellipse at 60% 25%, #A5B0BD, #4D5C73 56%, #1F2340 100%)",
    swatch: "#5A6B7E",
  },
  piedra: {
    label: "Piedra",
    bg: "radial-gradient(ellipse at 35% 30%, #6E7E91, #2D3552 65%, #1F2340 100%)",
    swatch: "#2D3552",
  },
  pizarra: {
    label: "Pizarra",
    bg: "radial-gradient(ellipse at 55% 28%, #7E8B9E, #333C5C 62%, #1F2340 100%)",
    swatch: "#333C5C",
  },
};

const TONE_KEYS: ToneKey[] = ["noche", "bruma", "alba", "piedra", "pizarra"];

const STATUS_META: Record<StatusKey, { label: string; cls: string }> = {
  published: {
    label: "Publicado",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  draft: {
    label: "Borrador",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  archived: {
    label: "Archivado",
    cls: "bg-zinc-500/15 text-zinc-600 dark:text-zinc-400",
  },
};

function formatQuote(text: string): string {
  const clean = text.trim();
  if (!clean) return "";
  if (
    (clean.startsWith("“") && clean.endsWith("”")) ||
    (clean.startsWith('"') && clean.endsWith('"'))
  ) {
    return clean;
  }
  return `“${clean}”`;
}

function normalizeTone(raw: string | null | undefined): ToneKey {
  if (raw && raw in TONES) return raw as ToneKey;
  return "noche";
}

function normalizeStatus(raw: string | null | undefined): StatusKey {
  if (raw === "published" || raw === "draft" || raw === "archived") return raw;
  return "draft";
}

interface DraftState {
  id: string | null;
  name: string;
  quote_es: string;
  quote_en: string;
  context_es: string;
  context_en: string;
  tone: ToneKey;
  image_key: string | null;
  status: StatusKey;
}

function fromRow(row: TestimonialRow): DraftState {
  return {
    id: row.id,
    name: row.name,
    quote_es: row.quote_es,
    quote_en: row.quote_en ?? "",
    context_es: row.context_es ?? "",
    context_en: row.context_en ?? "",
    tone: normalizeTone(row.tone),
    image_key: row.image_key ?? null,
    status: normalizeStatus(row.status),
  };
}

function emptyDraft(): DraftState {
  return {
    id: null,
    name: "",
    quote_es: "",
    quote_en: "",
    context_es: "",
    context_en: "",
    tone: "noche",
    image_key: null,
    status: "draft",
  };
}

function PreviewCard({
  name,
  quote,
  context,
  tone,
  imageKey,
  compact = false,
}: {
  name: string;
  quote: string;
  context: string;
  tone: ToneKey;
  imageKey: string | null;
  compact?: boolean;
}) {
  const photoUrl = publicMediaUrl(imageKey);
  const bg = TONES[tone].bg;

  return (
    <div
      className={`relative flex shrink-0 flex-col justify-between overflow-hidden rounded-[22px] text-left shadow-[0_14px_34px_rgba(31,35,64,0.14)] ${
        compact ? "h-[310px] w-[236px] p-5" : "h-[380px] w-[288px] p-6"
      }`}
      style={{ background: bg }}
    >
      {photoUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photoUrl}
            alt={name || "Testimonio"}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(31,35,64,0.18) 0%, rgba(31,35,64,0.52) 55%, rgba(31,35,64,0.88) 100%)",
            }}
          />
        </>
      )}

      <span className="relative z-10 w-fit rounded-full bg-[#F6F1E9]/92 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#1F2340]">
        {name.trim() || "Nombre"}
      </span>

      <div className="relative z-10 mt-auto space-y-2.5">
        <p
          className={`${
            compact ? "text-[17px]" : "text-[19px]"
          } font-serif italic leading-[1.35] text-[#F6F1E9]`}
        >
          {formatQuote(quote) || "“Escribe aquí el testimonio para verlo en vivo.”"}
        </p>
        {context.trim() && (
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#C9CFD6]/85">
            {context.trim()}
          </p>
        )}
      </div>
    </div>
  );
}

export function TestimonialsBuilder({
  initialTestimonials,
  role,
  webBaseUrl,
}: {
  initialTestimonials: TestimonialRow[];
  role: AdminRole;
  webBaseUrl: string;
}) {
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [items, setItems] = useState<TestimonialRow[]>(initialTestimonials);
  const [filter, setFilter] = useState<"all" | StatusKey>("all");
  const [draft, setDraft] = useState<DraftState>(() =>
    initialTestimonials[0] ? fromRow(initialTestimonials[0]) : emptyDraft()
  );
  const [previewLocale, setPreviewLocale] = useState<"es" | "en">("es");
  const [carouselPreviewOpen, setCarouselPreviewOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Stable key for R2 uploads even before a new testimonial is saved
  const [uploadEntityId] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `t_${Date.now()}`
  );

  const publishedCount = useMemo(
    () => items.filter((t) => t.status === "published").length,
    [items]
  );
  const draftCount = useMemo(
    () => items.filter((t) => t.status === "draft").length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((t) => t.status === filter);
  }, [items, filter]);

  const activePreviewQuote =
    previewLocale === "en"
      ? draft.quote_en.trim() || draft.quote_es
      : draft.quote_es;
  const activePreviewContext =
    previewLocale === "en"
      ? draft.context_en.trim() || draft.context_es
      : draft.context_es;

  // Build live carousel preview list (published items + current live draft reflected)
  const carouselPreviewItems = useMemo(() => {
    const base = items
      .filter((t) => t.status === "published" || t.id === draft.id)
      .map((t) =>
        t.id === draft.id
          ? {
              id: t.id,
              name: draft.name || t.name,
              quote_es: draft.quote_es || t.quote_es,
              quote_en: draft.quote_en,
              context_es: draft.context_es,
              context_en: draft.context_en,
              tone: draft.tone,
              image_key: draft.image_key,
            }
          : {
              id: t.id,
              name: t.name,
              quote_es: t.quote_es,
              quote_en: t.quote_en,
              context_es: t.context_es,
              context_en: t.context_en,
              tone: normalizeTone(t.tone),
              image_key: t.image_key,
            }
      );

    if (!draft.id && (draft.name.trim() || draft.quote_es.trim())) {
      base.unshift({
        id: "live-draft",
        name: draft.name || "Nuevo testimonio",
        quote_es: draft.quote_es,
        quote_en: draft.quote_en,
        context_es: draft.context_es,
        context_en: draft.context_en,
        tone: draft.tone,
        image_key: draft.image_key,
      });
    }

    return base;
  }, [items, draft]);

  function selectRow(row: TestimonialRow) {
    setDraft(fromRow(row));
    setFeedback(null);
  }

  function startNew() {
    setDraft(emptyDraft());
    setFeedback(null);
  }

  function save(overrideStatus?: StatusKey) {
    if (!canEdit) return;
    setFeedback(null);
    const nextStatus = overrideStatus ?? draft.status;

    if (!draft.name.trim()) {
      setFeedback({ kind: "err", text: "Escribe un nombre para la tarjeta." });
      return;
    }
    if (!draft.quote_es.trim()) {
      setFeedback({ kind: "err", text: "Escribe el testimonio en español." });
      return;
    }

    startTransition(async () => {
      const payload = {
        name: draft.name.trim(),
        quote_es: draft.quote_es.trim(),
        quote_en: draft.quote_en.trim(),
        context_es: draft.context_es.trim(),
        context_en: draft.context_en.trim(),
        tone: draft.tone,
        image_key: draft.image_key,
        status: nextStatus,
      };

      const res = draft.id
        ? await updateTestimonialAction(draft.id, payload)
        : await createTestimonialAction(payload);

      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error });
        return;
      }

      const saved = res.testimonial;
      setItems((prev) => {
        const exists = prev.some((i) => i.id === saved.id);
        return exists
          ? prev.map((i) => (i.id === saved.id ? saved : i))
          : [...prev, saved];
      });
      setDraft(fromRow(saved));
      setFeedback({
        kind: "ok",
        text:
          nextStatus === "published"
            ? "Testimonio publicado. Ya aparece en el carrusel de la landing."
            : "Cambios guardados.",
      });
    });
  }

  function moveItem(id: string, direction: -1 | 1) {
    if (!canEdit) return;
    const idx = items.findIndex((t) => t.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= items.length) return;

    const reordered = [...items];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    const updated = reordered.map((item, i) => ({ ...item, position: i }));
    setItems(updated);

    startTransition(async () => {
      const res = await reorderTestimonialsAction({
        orderedIds: updated.map((i) => i.id),
      });
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error });
      }
    });
  }

  function handleDelete() {
    if (!isOwner || !draft.id) return;
    const targetId = draft.id;
    setDeleteConfirmOpen(false);
    setFeedback(null);

    startTransition(async () => {
      const res = await deleteTestimonialAction(targetId);
      if (!res.ok) {
        setFeedback({ kind: "err", text: res.error });
        return;
      }
      const next = items.filter((t) => t.id !== targetId);
      setItems(next);
      setDraft(next[0] ? fromRow(next[0]) : emptyDraft());
      setFeedback({ kind: "ok", text: "Testimonio eliminado." });
    });
  }

  return (
    <div className="space-y-4">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-subtle/40 px-4 py-3">
        <div>
          <h1 className="text-base font-semibold text-fg">Testimonios</h1>
          <p className="text-xs text-fg-muted">
            {publishedCount} publicados en la landing · {draftCount} en borrador
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCarouselPreviewOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg transition hover:bg-bg-subtle"
          >
            <Eye className="h-3.5 w-3.5 text-accent" />
            <span>Vista previa del carrusel</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={startNew}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nuevo testimonio</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column builder layout */}
      <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Left column: List + order */}
        <aside className="flex flex-col gap-3 rounded-xl border border-border bg-bg p-3">
          <div className="flex items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-[11px]">
            {(
              [
                { key: "all", label: `Todos (${items.length})` },
                { key: "published", label: `Publicados (${publishedCount})` },
                { key: "draft", label: `Borradores (${draftCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`flex-1 rounded px-2 py-1 font-medium transition ${
                  filter === tab.key
                    ? "bg-bg text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-[620px] space-y-1.5 overflow-y-auto pr-0.5">
            {filteredItems.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-fg-muted">
                No hay testimonios en esta vista.
              </p>
            ) : (
              filteredItems.map((item) => {
                const isSelected = draft.id === item.id;
                const st = STATUS_META[normalizeStatus(item.status)];
                const tone = normalizeTone(item.tone);
                const fullIdx = items.findIndex((i) => i.id === item.id);
                const thumbUrl = publicMediaUrl(item.image_key);

                return (
                  <div
                    key={item.id}
                    className={`group flex items-start gap-2.5 rounded-lg border p-2.5 transition ${
                      isSelected
                        ? "border-accent/50 bg-accent/8"
                        : "border-border bg-bg hover:bg-bg-subtle/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectRow(item)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <span
                        className="mt-0.5 h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-white/15"
                        style={{ background: TONES[tone].bg }}
                      >
                        {thumbUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumbUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-fg">
                            {item.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${st.cls}`}
                          >
                            {st.label}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-fg-muted">
                          {item.quote_es}
                        </p>
                      </div>
                    </button>

                    {canEdit && filter === "all" && (
                      <div className="flex flex-col gap-0.5 opacity-70 transition group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={fullIdx === 0 || isPending}
                          onClick={() => moveItem(item.id, -1)}
                          aria-label={`Subir ${item.name}`}
                          className="rounded p-1 text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={fullIdx === items.length - 1 || isPending}
                          onClick={() => moveItem(item.id, 1)}
                          aria-label={`Bajar ${item.name}`}
                          className="rounded p-1 text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right column: Editor + Live Card Preview */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_328px]">
          {/* Builder Form */}
          <section className="space-y-4 rounded-xl border border-border bg-bg p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  {draft.id ? `Editando: ${draft.name || "Sin nombre"}` : "Nuevo testimonio"}
                </h2>
                <p className="text-[11px] text-fg-muted">
                  Se muestra en la sección “La calma también se hereda” de la página principal.
                </p>
              </div>

              <select
                aria-label="Estado del testimonio"
                disabled={!canEdit || isPending}
                value={draft.status}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, status: normalizeStatus(e.target.value) }))
                }
                className="rounded-md border border-border bg-bg-subtle px-2.5 py-1.5 text-xs font-medium text-fg focus:border-accent focus:outline-none"
              >
                <option value="draft">Borrador</option>
                <option value="published">Publicado</option>
                <option value="archived">Archivado</option>
              </select>
            </div>

            {feedback && (
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  feedback.kind === "ok"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Name */}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-fg">
                Nombre (etiqueta superior)
              </label>
              <input
                type="text"
                maxLength={80}
                disabled={!canEdit}
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Ej. Aura, Claudia Clemencia, Natalia"
                className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none"
              />
            </div>

            {/* Spanish Quote & Context */}
            <div className="space-y-3 rounded-lg border border-border bg-bg-subtle/35 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                Español (principal)
              </p>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-fg">Testimonio</label>
                  <span className="text-[11px] text-fg-muted">
                    {draft.quote_es.length}/400
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={400}
                  disabled={!canEdit}
                  value={draft.quote_es}
                  onChange={(e) => setDraft((d) => ({ ...d, quote_es: e.target.value }))}
                  placeholder="Dejé de pelear con el reloj a las 4am. Volver a la calma cambió mis mañanas."
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-fg">
                  Ciudad y edad (opcional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!canEdit}
                  value={draft.context_es}
                  onChange={(e) => setDraft((d) => ({ ...d, context_es: e.target.value }))}
                  placeholder="Ej. Bogotá · 54 años"
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-xs text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* English Quote & Context */}
            <div className="space-y-3 rounded-lg border border-border bg-bg-subtle/35 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                  English (versión /en)
                </p>
                <span className="text-[11px] text-fg-muted">
                  Si se deja vacío, usa español
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-fg">Quote (EN)</label>
                  <span className="text-[11px] text-fg-muted">
                    {draft.quote_en.length}/400
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={400}
                  disabled={!canEdit}
                  value={draft.quote_en}
                  onChange={(e) => setDraft((d) => ({ ...d, quote_en: e.target.value }))}
                  placeholder="I stopped fighting the clock at 4am. Coming back to calm changed my mornings."
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-fg">
                  City & age (optional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!canEdit}
                  value={draft.context_en}
                  onChange={(e) => setDraft((d) => ({ ...d, context_en: e.target.value }))}
                  placeholder="e.g. Bogotá · 54"
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-xs text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Visual Style: Tone + Optional Photo */}
            <div className="space-y-3 rounded-lg border border-border bg-bg-subtle/35 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                Estilo visual de la tarjeta
              </p>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-fg">Tono Galene</span>
                <div className="flex flex-wrap gap-2">
                  {TONE_KEYS.map((key) => {
                    const selected = draft.tone === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => setDraft((d) => ({ ...d, tone: key }))}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                          selected
                            ? "border-accent bg-accent/10 font-medium text-fg"
                            : "border-border bg-bg text-fg-muted hover:text-fg"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/20"
                          style={{ background: TONES[key].bg }}
                        />
                        <span>{TONES[key].label}</span>
                        {selected && <Check className="h-3 w-3 text-accent" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <MediaUploadField
                  kind="testimonial_photo"
                  entityId={draft.id ?? uploadEntityId}
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  label="Foto de fondo (opcional)"
                  hint="JPG, PNG o WebP. Si subes foto, se aplica un velo oscuro para mantener la lectura."
                  currentKey={draft.image_key}
                  disabled={!canEdit || isPending}
                  onUploaded={(res) => {
                    setDraft((d) => ({ ...d, image_key: res.key }));
                  }}
                />
                {draft.image_key && canEdit && (
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, image_key: null }))}
                    className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
                  >
                    <ImageOff className="h-3.5 w-3.5" />
                    <span>Quitar foto y usar tono Galene</span>
                  </button>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <div>
                {isOwner && draft.id && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-red-500/30 px-3 text-xs font-medium text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => save()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg px-3.5 text-xs font-medium text-fg transition hover:bg-bg-subtle disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isPending ? "Guardando…" : "Guardar"}</span>
                  </button>

                  {draft.status !== "published" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => save("published")}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Guardar y publicar</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Live Card Preview */}
          <aside className="flex flex-col items-center gap-3 rounded-xl border border-border bg-[#F6F1E9] p-5 text-[#1F2340] xl:sticky xl:top-4 xl:self-start">
            <div className="flex w-full items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5A6B7E]">
                Vista previa en vivo
              </span>
              <div className="inline-flex rounded-full border border-[#E6E0D6] bg-white/70 p-0.5 text-[10px] font-medium">
                <button
                  type="button"
                  onClick={() => setPreviewLocale("es")}
                  className={`rounded-full px-2 py-0.5 transition ${
                    previewLocale === "es"
                      ? "bg-[#1F2340] text-[#F6F1E9]"
                      : "text-[#5A6B7E]"
                  }`}
                >
                  ES
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLocale("en")}
                  className={`rounded-full px-2 py-0.5 transition ${
                    previewLocale === "en"
                      ? "bg-[#1F2340] text-[#F6F1E9]"
                      : "text-[#5A6B7E]"
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="py-2">
              <PreviewCard
                name={draft.name}
                quote={activePreviewQuote}
                context={activePreviewContext}
                tone={draft.tone}
                imageKey={draft.image_key}
              />
            </div>

            <p className="text-center text-[11px] leading-relaxed text-[#5A6B7E]">
              Así se verá esta tarjeta en el carrusel horizontal de la página principal.
            </p>
          </aside>
        </div>
      </div>

      {/* Full Carousel Live Preview Modal */}
      <AdminPreviewModal
        open={carouselPreviewOpen}
        title="Sección de testimonios (carrusel horizontal)"
        liveUrl={webBaseUrl}
        onClose={() => setCarouselPreviewOpen(false)}
      >
        <div className="space-y-6 bg-[#F6F1E9] py-10 text-[#1F2340]">
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <div className="inline-flex rounded-full border border-[#E6E0D6] bg-white/70 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setPreviewLocale("es")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  previewLocale === "es"
                    ? "bg-[#1F2340] text-[#F6F1E9]"
                    : "text-[#5A6B7E]"
                }`}
              >
                ES
              </button>
              <button
                type="button"
                onClick={() => setPreviewLocale("en")}
                className={`rounded-full px-2.5 py-0.5 transition ${
                  previewLocale === "en"
                    ? "bg-[#1F2340] text-[#F6F1E9]"
                    : "text-[#5A6B7E]"
                }`}
              >
                EN
              </button>
            </div>

            <h2 className="font-serif text-3xl font-light tracking-[-0.02em] text-[#1F2340]">
              {previewLocale === "en"
                ? "Calm is also inherited."
                : "La calma también se hereda."}
            </h2>
            <p className="max-w-md text-sm text-[#5A6B7E]">
              {previewLocale === "en"
                ? "Stories from women learning to meet the night without fear."
                : "Historias de mujeres que vuelven a la calma, noche a noche."}
            </p>
          </div>

          {carouselPreviewItems.length === 0 ? (
            <p className="px-6 text-center text-xs text-[#5A6B7E]">
              Publica al menos un testimonio para verlo en el carrusel.
            </p>
          ) : (
            <div className="overflow-x-auto px-6 pb-2">
              <div className="flex w-max gap-4">
                {carouselPreviewItems.map((item) => (
                  <PreviewCard
                    key={item.id}
                    compact
                    name={item.name}
                    quote={
                      previewLocale === "en"
                        ? item.quote_en.trim() || item.quote_es
                        : item.quote_es
                    }
                    context={
                      previewLocale === "en"
                        ? item.context_en.trim() || item.context_es
                        : item.context_es
                    }
                    tone={item.tone}
                    imageKey={item.image_key}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="mx-auto max-w-xl px-6">
            <div className="flex items-center gap-2">
              <div className="h-[1.5px] flex-1 bg-[#1F2340]" />
              <div className="h-[1.5px] w-16 border-t-[1.5px] border-dashed border-[#5A6B7E]" />
            </div>
            <p className="mt-2.5 text-right text-[10px] uppercase tracking-[0.14em] text-[#5A6B7E]">
              {previewLocale === "en" ? "And those yet to come" : "Y las que vienen"}
            </p>
          </div>
        </div>
      </AdminPreviewModal>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title="Eliminar testimonio"
        description={`¿Seguro que quieres eliminar el testimonio de “${draft.name}”? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
