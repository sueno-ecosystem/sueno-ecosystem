"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Circle,
  Clock,
  ExternalLink,
  Eye,
  Film,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import {
  approvePostAction,
  createPostAction,
  deletePostAction,
  ensureInlineVideoDraftAction,
  syncInlineVideoAction,
  updatePostAction,
} from "@/app/actions/content";
import { formatDateTime, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { VideoUploadField } from "@/components/videos/VideoUploadField";
import {
  parseBlocks,
  RichTextBlocksEditor,
  type ColumnLayout,
  type LeafRichTextBlock,
  type RichTextBlock,
} from "@/components/posts/RichTextBlocksEditor";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { AdminPreviewModal } from "@/components/AdminPreviewModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type VideoOption = {
  id: string;
  title: string;
  title_es?: string | null;
  slug: string;
  video_key?: string | null;
  poster_key?: string | null;
  duration_seconds?: number | null;
};
type SeriesOption = { id: string; title: string; title_es?: string | null };

function previewColumnsClass(layout: ColumnLayout): string {
  switch (layout) {
    case "60-40":
      return "@md:grid-cols-[3fr_2fr]";
    case "40-60":
      return "@md:grid-cols-[2fr_3fr]";
    case "3-col":
      return "@md:grid-cols-3";
    case "50-50":
    default:
      return "@md:grid-cols-2";
  }
}

function renderPreviewLeaf(block: LeafRichTextBlock, key: string | number) {
  if (block.type === "heading") {
    if (block.level === 3) {
      return (
        <h3 key={key} className="pt-2 font-serif text-xl leading-snug text-[#1F2340]">
          {block.text}
        </h3>
      );
    }
    return (
      <h2 key={key} className="pt-2 font-serif text-2xl leading-snug text-[#1F2340]">
        {block.text}
      </h2>
    );
  }
  if (block.type === "quote") {
    return (
      <blockquote
        key={key}
        className="border-l-2 border-[#B8893E] pl-4 font-serif text-lg italic text-[#1F2340]"
      >
        {block.text}
      </blockquote>
    );
  }
  if (block.type === "list") {
    const items = block.items.map((x) => x.trim()).filter(Boolean);
    if (items.length === 0) return null;
    return (
      <ul key={key} className="list-disc space-y-1 pl-5">
        {items.map((it, j) => (
          <li key={j}>{it}</li>
        ))}
      </ul>
    );
  }
  if (block.type === "link") {
    return (
      <p key={key}>
        <span className="underline decoration-[#B8893E] underline-offset-4">
          {block.label}
        </span>
      </p>
    );
  }
  if (block.type === "image") {
    const src = publicMediaUrl(block.key);
    if (!src) return null;
    return (
      <figure key={key} className="space-y-1.5">
        <div className="overflow-hidden rounded-xl border border-[#E6E0D6]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={block.alt || block.caption || ""}
            className="w-full object-cover"
          />
        </div>
        {block.caption && (
          <figcaption className="text-xs leading-relaxed text-[#5A6B7E]">
            {block.caption}
          </figcaption>
        )}
      </figure>
    );
  }
  return (
    <p key={key} className="whitespace-pre-line">
      {block.text}
    </p>
  );
}

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function defaultScheduleLocal(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toDatetimeLocal(d.toISOString());
}

export function PostEditor({
  initialPost,
  defaultType = "article",
  pillars,
  videos,
  seriesList = [],
  initialSeriesId = null,
  role,
  membershipEnabled = false,
  webBaseUrl = "https://galenerituals.com",
}: {
  initialPost: PostRow | null;
  defaultType?: "article" | "episode" | "video";
  pillars: PillarRow[];
  videos: VideoOption[];
  seriesList?: SeriesOption[];
  initialSeriesId?: string | null;
  role: AdminRole;
  membershipEnabled?: boolean;
  webBaseUrl?: string;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const canApprove = role === "owner" || role === "reviewer";
  const isOwner = role === "owner";

  const [post, setPost] = useState<PostRow | null>(initialPost);
  const [uploadEntityId] = useState(() => initialPost?.id ?? crypto.randomUUID());

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Spanish-first primary fields (fallback to title/excerpt/body for legacy rows)
  const [type, setType] = useState<"article" | "episode" | "video">(
    (initialPost?.type as "article" | "episode" | "video") ?? defaultType
  );
  const [titleEs, setTitleEs] = useState(
    initialPost?.title_es || initialPost?.title || ""
  );
  const [excerptEs, setExcerptEs] = useState(
    initialPost?.excerpt_es || initialPost?.excerpt || ""
  );
  const [bodyEs, setBodyEs] = useState<RichTextBlock[]>(() => {
    const es = parseBlocks(initialPost?.body_es);
    return es.length > 0 ? es : parseBlocks(initialPost?.body);
  });

  const [coverKey, setCoverKey] = useState<string | null>(
    initialPost?.cover_key ?? null
  );
  const [pillar, setPillar] = useState(initialPost?.pillar ?? pillars[0]?.slug ?? "");
  const [access, setAccess] = useState<"free" | "members">(
    initialPost?.access === "members" ? "members" : "free"
  );
  const [pinnedThisWeek, setPinnedThisWeek] = useState(
    initialPost?.pinned_this_week ?? false
  );
  const [scheduleLocal, setScheduleLocal] = useState(
    () => toDatetimeLocal(initialPost?.published_at ?? null) || defaultScheduleLocal()
  );

  // Type-specific & inline video fields
  const initialVideoObj = initialPost?.video_id
    ? videos.find((v) => v.id === initialPost.video_id) ?? null
    : null;
  const [videoId, setVideoId] = useState(initialPost?.video_id ?? "");
  const [inlineVideoKey, setInlineVideoKey] = useState<string | null>(
    initialVideoObj?.video_key ?? null
  );
  const [inlinePosterKey, setInlinePosterKey] = useState<string | null>(
    initialVideoObj?.poster_key ?? null
  );
  const [inlineDuration, setInlineDuration] = useState<number | null>(
    initialVideoObj?.duration_seconds ?? null
  );
  const [seriesId, setSeriesId] = useState<string>(initialSeriesId ?? "");
  const [pickExistingVideo, setPickExistingVideo] = useState(false);
  const [preparingVideo, setPreparingVideo] = useState(false);

  const [episodeNumber, setEpisodeNumber] = useState(
    initialPost?.episode_number !== null && initialPost?.episode_number !== undefined
      ? String(initialPost.episode_number)
      : ""
  );
  const [youtubeUrl, setYoutubeUrl] = useState(initialPost?.youtube_url ?? "");
  const [appleUrl, setAppleUrl] = useState(initialPost?.apple_podcasts_url ?? "");
  const [spotifyUrl, setSpotifyUrl] = useState(initialPost?.spotify_url ?? "");

  // Advanced fields (slug, SEO, optional English version)
  const [slug, setSlug] = useState(initialPost?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialPost?.slug));
  const [seoTitle, setSeoTitle] = useState(initialPost?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initialPost?.seo_description ?? ""
  );

  const hasDistinctEnglish = Boolean(
    initialPost &&
      initialPost.title_es &&
      initialPost.title &&
      initialPost.title !== initialPost.title_es
  );
  const [showEnglish, setShowEnglish] = useState(hasDistinctEnglish);
  const [titleEn, setTitleEn] = useState(
    hasDistinctEnglish ? (initialPost?.title ?? "") : ""
  );
  const [excerptEn, setExcerptEn] = useState(
    hasDistinctEnglish ? (initialPost?.excerpt ?? "") : ""
  );
  const [bodyEn, setBodyEn] = useState<RichTextBlock[]>(() =>
    hasDistinctEnglish ? parseBlocks(initialPost?.body) : []
  );

  const needsMedical = pillar === "medications" || Boolean(post?.needs_medical_review);
  const medicalOk = !needsMedical || Boolean(post?.reviewed_at);
  const coverUrl = publicMediaUrl(coverKey);
  const effectiveSlug = (slugTouched ? slug : slugify(titleEs)).trim() || "publicacion";

  function buildPayload(
    targetStatus: "draft" | "scheduled" | "published" | "archived",
    publishedAtIso: string | null
  ) {
    const cleanTitleEs = titleEs.trim();
    const cleanExcerptEs = excerptEs.trim() || null;
    const cleanTitleEn = showEnglish && titleEn.trim() ? titleEn.trim() : cleanTitleEs;
    const cleanExcerptEn =
      showEnglish && excerptEn.trim() ? excerptEn.trim() : cleanExcerptEs;
    const cleanBodyEn = showEnglish && bodyEn.length > 0 ? bodyEn : bodyEs;

    const epNum = episodeNumber.trim() ? parseInt(episodeNumber.trim(), 10) : null;

    return {
      type,
      slug: effectiveSlug,
      title: cleanTitleEn,
      title_es: cleanTitleEs,
      excerpt: cleanExcerptEn,
      excerpt_es: cleanExcerptEs,
      body: cleanBodyEn,
      body_es: bodyEs,
      cover_key: coverKey,
      pillar: pillar || null,
      access: membershipEnabled ? access : "free",
      pinned_this_week: pinnedThisWeek,
      status: targetStatus,
      published_at: publishedAtIso,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
      video_id: type === "video" || type === "episode" ? videoId || null : null,
      episode_number:
        type === "episode" && epNum && Number.isFinite(epNum) && epNum > 0 ? epNum : null,
      youtube_url: type === "episode" ? youtubeUrl.trim() || null : null,
      apple_podcasts_url: type === "episode" ? appleUrl.trim() || null : null,
      spotify_url: type === "episode" ? spotifyUrl.trim() || null : null,
    };
  }

  async function prepareInlineVideoUpload() {
    if (!canEdit || videoId) return;
    setPreparingVideo(true);
    setErrorMsg(null);
    const res = await ensureInlineVideoDraftAction({
      title: titleEs.trim() || "Nuevo video",
      pillar: pillar || pillars[0]?.slug || "environment",
      access: membershipEnabled ? access : "free",
    });
    setPreparingVideo(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo preparar la subida del video.");
      return;
    }
    setVideoId(res.data.id);
  }

  async function syncAttachedVideo(targetStatus: "draft" | "scheduled" | "published" | "archived") {
    if (!videoId || (type !== "video" && type !== "episode")) return;
    const cleanTitle = titleEs.trim() || "Video";
    const cleanSummary = excerptEs.trim() || null;
    const canPublishVideo =
      targetStatus === "published" && Boolean(inlineVideoKey) && Boolean(inlinePosterKey);
    await syncInlineVideoAction({
      videoId,
      title: showEnglish && titleEn.trim() ? titleEn.trim() : cleanTitle,
      title_es: cleanTitle,
      summary: showEnglish && excerptEn.trim() ? excerptEn.trim() : cleanSummary,
      summary_es: cleanSummary,
      pillar: pillar || pillars[0]?.slug || "environment",
      ...(inlineVideoKey ? { video_key: inlineVideoKey } : {}),
      ...(inlinePosterKey ? { poster_key: inlinePosterKey } : {}),
      ...(inlineDuration ? { duration_seconds: inlineDuration } : {}),
      ...(canPublishVideo ? { status: "published" } : {}),
      series_id: seriesId || null,
    });
  }

  async function saveWithStatus(
    targetStatus: "draft" | "scheduled" | "published" | "archived",
    customPublishedAtIso?: string | null
  ) {
    if (!canEdit) return;
    if (!titleEs.trim()) {
      setErrorMsg("Escribe un título antes de guardar.");
      return;
    }
    if ((targetStatus === "published" || targetStatus === "scheduled") && !medicalOk) {
      setErrorMsg(
        "El tema Medicamentos requiere aprobación médica antes de publicar o programar."
      );
      return;
    }

    let publishedAtIso: string | null = post?.published_at ?? null;
    if (targetStatus === "published") {
      publishedAtIso = publishedAtIso ?? new Date().toISOString();
    } else if (targetStatus === "scheduled") {
      publishedAtIso = customPublishedAtIso ?? null;
      if (!publishedAtIso) {
        setErrorMsg("Elige una fecha y hora para programar.");
        return;
      }
    }

    setSaving(true);
    setToast(null);
    setErrorMsg(null);

    const payload = buildPayload(targetStatus, publishedAtIso);
    const successMessages: Record<typeof targetStatus, string> = {
      draft: "Borrador guardado.",
      scheduled: "Publicación programada.",
      published: "Publicado en el sitio.",
      archived: "Publicación archivada.",
    };

    if (!post) {
      const { status: st, ...rest } = payload;
      const createPayload = {
        ...rest,
        status: st === "archived" ? "draft" : st,
      };
      const res = await createPostAction(createPayload);
      setSaving(false);
      if (res.error || !res.data) {
        setErrorMsg(res.error ?? "No se pudo guardar la publicación.");
        return;
      }
      setPost(res.data);
      setSlug(res.data.slug);
      setSlugTouched(true);
      await syncAttachedVideo(targetStatus);
      setScheduleOpen(false);
      setToast(successMessages[targetStatus]);
      router.replace(`/posts/${res.data.id}`);
      router.refresh();
      return;
    }

    const res = await updatePostAction(post.id, payload);
    setSaving(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo actualizar la publicación.");
      return;
    }
    setPost(res.data);
    setSlug(res.data.slug);
    await syncAttachedVideo(targetStatus);
    setScheduleOpen(false);
    setToast(successMessages[targetStatus]);
    router.refresh();
  }

  async function handleConfirmSchedule() {
    if (!scheduleLocal) {
      setErrorMsg("Elige fecha y hora para programar.");
      return;
    }
    const dt = new Date(scheduleLocal);
    if (Number.isNaN(dt.getTime())) {
      setErrorMsg("Fecha inválida.");
      return;
    }
    await saveWithStatus("scheduled", dt.toISOString());
  }

  async function handleApproveMedical() {
    if (!canApprove || !post) return;
    setSaving(true);
    setErrorMsg(null);
    const res = await approvePostAction(post.id);
    setSaving(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo aprobar la revisión médica.");
      return;
    }
    setPost(res.data);
    setToast("Revisión médica aprobada.");
    router.refresh();
  }

  async function handleDelete() {
    if (!isOwner || !post) return;
    setSaving(true);
    const res = await deletePostAction(post.id);
    if (res.error) {
      setErrorMsg(res.error);
      setSaving(false);
      setDeleteOpen(false);
      return;
    }
    router.push("/posts");
    router.refresh();
  }

  const isLive = post?.status === "published";
  const liveUrl = post ? `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${post.slug}` : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-24 md:pb-10">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/posts"
            className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-border px-2.5 text-xs text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Publicaciones</span>
          </Link>
          {post ? (
            <StatusBadge status={post.status} />
          ) : (
            <span className="rounded border border-border bg-bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg-muted">
              Nueva
            </span>
          )}
          {isLive && liveUrl && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
            >
              <span>Ver en el sitio</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Desktop primary actions: Vista previa · Guardar borrador · Clock (Programar) · Publicar ahora */}
        {canEdit && (
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg hover:bg-bg-subtle"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Vista previa</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void saveWithStatus("draft")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Guardar borrador</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => setScheduleOpen((v) => !v)}
              title="Programar fecha de publicación"
              aria-label="Programar publicación"
              aria-expanded={scheduleOpen}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition disabled:opacity-50 ${
                scheduleOpen || post?.status === "scheduled"
                  ? "border-accent bg-accent/15 text-fg"
                  : "border-border bg-bg text-fg-muted hover:text-fg"
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>Programar</span>
            </button>

            <button
              type="button"
              disabled={saving || !medicalOk}
              onClick={() => void saveWithStatus("published")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isLive ? "Actualizar" : "Publicar ahora"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Inline Schedule Popover (triggered by Clock button) */}
      {scheduleOpen && canEdit && (
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-accent/40 bg-accent/5 p-4">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
              <Clock className="h-3.5 w-3.5 text-accent" />
              <span>Programar publicación</span>
            </p>
            <p className="text-[11px] text-fg-muted">
              Se publicará automáticamente en la fecha y hora que elijas.
            </p>
            <input
              type="datetime-local"
              value={scheduleLocal}
              onChange={(e) => setScheduleLocal(e.target.value)}
              className="mt-2 h-11 rounded-md border border-border bg-bg px-3 text-base text-fg md:h-9 md:text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="min-h-[38px] rounded-md border border-border px-3 text-xs text-fg-muted"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving || !medicalOk}
              onClick={() => void handleConfirmSchedule()}
              className="min-h-[38px] rounded-md bg-accent px-4 text-xs font-medium text-accent-fg disabled:opacity-50"
            >
              Confirmar programación
            </button>
          </div>
        </div>
      )}

      {post?.status === "scheduled" && post.published_at && (
        <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>Programado para: {formatDateTime(post.published_at)}</span>
        </div>
      )}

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

      {/* Medical review card — ONLY when topic is Medicamentos */}
      {needsMedical && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            {medicalOk ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Circle className="h-4 w-4 text-amber-600" />
            )}
            <span className="text-fg">
              {post?.reviewed_at
                ? "Revisión médica aprobada."
                : "El tema Medicamentos requiere revisión médica antes de publicar (guarda borrador primero si es nueva)."}
            </span>
          </div>
          {canApprove && post && !post.reviewed_at && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleApproveMedical()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Aprobar revisión</span>
            </button>
          )}
        </div>
      )}

      {/* Main 1-screen composer */}
      <div className="space-y-5 rounded-xl border border-border bg-bg p-5 sm:p-6">
        {/* Type pill selector + Topic */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Tipo</label>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-bg-subtle p-1">
              {(
                [
                  ["article", "Artículo"],
                  ["episode", "Episodio"],
                  ["video", "Video"],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setType(val)}
                  className={`min-h-[36px] rounded-md text-xs font-medium transition ${
                    type === val
                      ? "bg-bg text-fg shadow-sm"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Tema</label>
            <select
              value={pillar}
              onChange={(e) => setPillar(e.target.value)}
              disabled={!canEdit}
              className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-[46px] md:text-sm"
            >
              <option value="">Sin tema</option>
              {pillars.map((pl) => (
                <option key={pl.slug} value={pl.slug}>
                  {pl.title_es || pl.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-fg">Título</label>
          <input
            autoFocus={!post}
            value={titleEs}
            onChange={(e) => setTitleEs(e.target.value)}
            disabled={!canEdit}
            maxLength={200}
            placeholder="Por qué te despiertas a las 4am"
            className="h-12 w-full rounded-md border border-border bg-bg px-3.5 text-base font-medium text-fg placeholder:text-fg-muted"
          />
        </div>

        {/* Excerpt */}
        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-fg">
            Resumen corto <span className="font-normal text-fg-muted">(opcional)</span>
          </label>
          <textarea
            rows={2}
            maxLength={600}
            value={excerptEs}
            onChange={(e) => setExcerptEs(e.target.value)}
            disabled={!canEdit}
            placeholder="Una o dos líneas para invitar a leer en la comunidad."
            className="w-full rounded-md border border-border bg-bg px-3.5 py-2 text-base text-fg placeholder:text-fg-muted md:text-sm"
          />
        </div>

        {/* Cover image */}
        <div className="space-y-2">
          <MediaUploadField
            kind="post_cover"
            entityId={uploadEntityId}
            accept="image/*"
            label="Portada (opcional)"
            hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
            currentKey={coverKey}
            disabled={!canEdit}
            onUploaded={async (res) => {
              setCoverKey(res.key);
              if (post) {
                await updatePostAction(post.id, { cover_key: res.key });
                setToast("Portada actualizada.");
              }
            }}
          />
          {coverUrl && (
            <div className="flex flex-wrap items-end gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
                alt={titleEs || "Portada"}
                className="h-40 rounded-lg border border-border object-cover"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={async () => {
                    setCoverKey(null);
                    if (post) {
                      await updatePostAction(post.id, { cover_key: null });
                      setToast("Portada eliminada.");
                    }
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-border px-2.5 text-xs text-fg-muted hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Quitar portada</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Unified Video Uploader (directly inside the composer for Video or Episode) */}
        {(type === "video" || type === "episode") && (
          <div className="space-y-4 rounded-lg border border-border bg-bg-subtle/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-accent" />
                <p className="text-xs font-semibold text-fg">
                  {type === "video" ? "Video (MP4)" : "Video del episodio (opcional)"}
                </p>
              </div>
              {videos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPickExistingVideo((v) => !v)}
                  className="text-[11px] font-medium text-accent hover:underline"
                >
                  {pickExistingVideo ? "Subir un video nuevo" : "O elegir un video ya subido"}
                </button>
              )}
            </div>

            {pickExistingVideo ? (
              <div className="space-y-1.5">
                <select
                  value={videoId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setVideoId(nextId);
                    const found = videos.find((v) => v.id === nextId);
                    setInlineVideoKey(found?.video_key ?? null);
                    setInlinePosterKey(found?.poster_key ?? null);
                    setInlineDuration(found?.duration_seconds ?? null);
                  }}
                  disabled={!canEdit}
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                >
                  <option value="">Seleccionar video existente…</option>
                  {videos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title_es || v.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : !videoId ? (
              <div className="space-y-2">
                <p className="text-xs text-fg-muted">
                  Sube el archivo MP4 aquí mismo. Se guardará automáticamente en la biblioteca y en
                  esta publicación al mismo tiempo.
                </p>
                {canEdit && (
                  <button
                    type="button"
                    disabled={preparingVideo}
                    onClick={() => void prepareInlineVideoUpload()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>{preparingVideo ? "Preparando…" : "Subir video (MP4)"}</span>
                  </button>
                )}
              </div>
            ) : (
              <VideoUploadField
                videoId={videoId}
                access={membershipEnabled ? access : "free"}
                currentKey={inlineVideoKey}
                disabled={!canEdit}
                onUploaded={async ({ key, durationSeconds }) => {
                  setInlineVideoKey(key);
                  setInlineDuration(durationSeconds);
                  await syncInlineVideoAction({
                    videoId,
                    video_key: key,
                    duration_seconds: durationSeconds,
                  });
                  setToast("Video subido y listo.");
                }}
                onPosterCaptured={async (posterKey) => {
                  setInlinePosterKey(posterKey);
                  await syncInlineVideoAction({ videoId, poster_key: posterKey });
                  setToast("Portada del video capturada automáticamente.");
                }}
              />
            )}

            {videoId && seriesList.length > 0 && (
              <div className="space-y-1 border-t border-border pt-3">
                <label className="block text-xs font-medium text-fg">
                  Serie en Aprende <span className="font-normal text-fg-muted">(opcional)</span>
                </label>
                <select
                  value={seriesId}
                  onChange={(e) => setSeriesId(e.target.value)}
                  disabled={!canEdit}
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                >
                  <option value="">Sin serie (video suelto)</option>
                  {seriesList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title_es || s.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Conditional: Episode fields (ONLY for type = episode) */}
        {type === "episode" && (
          <div className="space-y-3 rounded-lg border border-border bg-bg-subtle/50 p-4">
            <p className="text-xs font-semibold text-fg">Datos del episodio</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Nº de episodio</label>
                <input
                  type="number"
                  min={1}
                  value={episodeNumber}
                  onChange={(e) => setEpisodeNumber(e.target.value)}
                  disabled={!canEdit}
                  placeholder="12"
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">YouTube</label>
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  disabled={!canEdit}
                  placeholder="https://youtube.com/..."
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Apple Podcasts</label>
                <input
                  type="url"
                  value={appleUrl}
                  onChange={(e) => setAppleUrl(e.target.value)}
                  disabled={!canEdit}
                  placeholder="https://podcasts.apple.com/..."
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Spotify</label>
                <input
                  type="url"
                  value={spotifyUrl}
                  onChange={(e) => setSpotifyUrl(e.target.value)}
                  disabled={!canEdit}
                  placeholder="https://open.spotify.com/..."
                  className="h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:h-10 md:text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="space-y-2">
          <label className="block text-xs font-medium text-fg">Contenido</label>
          <p className="text-[11px] text-fg-muted">
            Agrega párrafos, imágenes, citas o filas en columnas. Arrastra cualquier bloque desde el
            ícono lateral para moverlo o colocarlo dentro de una columna.
          </p>
          <RichTextBlocksEditor
            blocks={bodyEs}
            uploadEntityId={uploadEntityId}
            disabled={!canEdit}
            onChange={setBodyEs}
          />
        </div>

        {/* Pin toggle + optional Access (only when membership enabled) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <label className="flex min-h-[36px] items-center gap-2 text-xs text-fg">
            <input
              type="checkbox"
              checked={pinnedThisWeek}
              onChange={(e) => setPinnedThisWeek(e.target.checked)}
              disabled={!canEdit}
            />
            <span>Destacar en &ldquo;Esta semana&rdquo; en Inicio</span>
          </label>

          {membershipEnabled && (
            <select
              value={access}
              onChange={(e) => setAccess(e.target.value as "free" | "members")}
              disabled={!canEdit}
              className="h-9 rounded-md border border-border bg-bg px-3 text-xs text-fg"
            >
              <option value="free">Gratis</option>
              <option value="members">Solo miembros</option>
            </select>
          )}
        </div>
      </div>

      {/* Collapsed Advanced Section */}
      <AdvancedSection
        title="Opciones avanzadas"
        description="Enlace (slug), SEO, versión en inglés, historial y archivar."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">Enlace (slug)</label>
            <input
              value={slugTouched ? slug : slugify(titleEs)}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              }}
              disabled={!canEdit}
              maxLength={120}
              className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">Título para Google (SEO)</label>
            <input
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              disabled={!canEdit}
              maxLength={160}
              placeholder="Si queda vacío, usa el título"
              className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-medium text-fg">
            Descripción para Google (SEO)
          </label>
          <input
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            disabled={!canEdit}
            maxLength={320}
            placeholder="Resumen corto para buscadores"
            className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
          />
        </div>

        {/* Single English toggle */}
        <div className="space-y-3 border-t border-border pt-3">
          <label className="flex items-center gap-2 text-xs font-medium text-fg">
            <input
              type="checkbox"
              checked={showEnglish}
              onChange={(e) => setShowEnglish(e.target.checked)}
              disabled={!canEdit}
            />
            <span>Agregar versión en inglés</span>
          </label>

          {showEnglish && (
            <div className="space-y-3 rounded-lg border border-border bg-bg-subtle/40 p-3">
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Title (EN)</label>
                <input
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  disabled={!canEdit}
                  maxLength={200}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Excerpt (EN)</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={excerptEn}
                  onChange={(e) => setExcerptEn(e.target.value)}
                  disabled={!canEdit}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-fg-muted">Body (EN)</label>
                <RichTextBlocksEditor
                  blocks={bodyEn}
                  uploadEntityId={uploadEntityId}
                  disabled={!canEdit}
                  onChange={setBodyEn}
                />
              </div>
            </div>
          )}
        </div>

        {post && (
          <div className="space-y-3 border-t border-border pt-3">
            <AuditHistoryTab tableName="posts" rowId={post.id} />
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {canEdit && post.status !== "archived" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveWithStatus("archived")}
                  className="min-h-[38px] rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
                >
                  Archivar publicación
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-red-500/30 px-3 text-xs text-red-500 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Eliminar permanentemente</span>
                </button>
              )}
            </div>
          </div>
        )}
      </AdvancedSection>

      {/* Sticky mobile action bar */}
      {canEdit && (
        <div className="admin-mobile-bar flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            aria-label="Vista previa"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-border bg-bg px-3 text-fg"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveWithStatus("draft")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs font-medium text-fg"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Borrador</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setScheduleOpen((v) => !v)}
            aria-label="Programar publicación"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border px-3 text-fg ${
              scheduleOpen ? "border-accent bg-accent/15" : "border-border bg-bg"
            }`}
          >
            <Clock className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={saving || !medicalOk}
            onClick={() => void saveWithStatus("published")}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isLive ? "Actualizar" : "Publicar"}</span>
          </button>
        </div>
      )}

      <AdminPreviewModal
        open={previewOpen}
        title={titleEs || "Nueva publicación"}
        liveUrl={isLive ? liveUrl : null}
        onClose={() => setPreviewOpen(false)}
      >
        <article className="mx-auto max-w-[680px] px-6 py-8">
          <div className="flex flex-wrap items-center gap-2">
            {pillar && (
              <span className="rounded-full bg-[#EFE7D9] px-3 py-1 text-[11px] font-medium text-[#6B5430]">
                {pillars.find((pl) => pl.slug === pillar)?.title_es ||
                  pillars.find((pl) => pl.slug === pillar)?.title ||
                  pillar}
              </span>
            )}
            <span className="rounded-full border border-[#E6E0D6] px-2.5 py-0.5 text-[11px] text-[#5A6B7E]">
              {type === "episode" ? "Episodio" : type === "video" ? "Video" : "Artículo"}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-3xl leading-[1.08] text-[#1F2340] sm:text-4xl">
            {type === "episode" && episodeNumber
              ? `Ep. ${episodeNumber} · ${titleEs || "Sin título"}`
              : titleEs || "Sin título"}
          </h1>

          {excerptEs && (
            <p className="mt-3 text-[15px] leading-relaxed text-[#5A6B7E]">{excerptEs}</p>
          )}

          {coverUrl && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[#E6E0D6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
                alt={titleEs || "Portada"}
                className="max-h-[360px] w-full object-cover"
              />
            </div>
          )}

          {(type === "video" || type === "episode") && inlineVideoKey && (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#E6E0D6] bg-[#161A31] px-4 py-3 text-xs text-[#F6F1E9]">
              <Film className="h-4 w-4 text-[#C59B43]" />
              <span>Video listo para reproducirse en el sitio</span>
            </div>
          )}

          {type === "episode" && (youtubeUrl || appleUrl || spotifyUrl) && (
            <div className="mt-5 flex flex-wrap gap-2">
              {youtubeUrl && (
                <span className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1 text-xs text-[#1F2340]">
                  Ver en YouTube
                </span>
              )}
              {appleUrl && (
                <span className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1 text-xs text-[#1F2340]">
                  Apple Podcasts
                </span>
              )}
              {spotifyUrl && (
                <span className="rounded-full border border-[#E6E0D6] bg-white px-3 py-1 text-xs text-[#1F2340]">
                  Spotify
                </span>
              )}
            </div>
          )}

          <div className="mt-7 space-y-5 text-[16px] leading-relaxed text-[#2B3050]">
            {bodyEs.length === 0 ? (
              <p className="text-sm italic text-[#8E96A4]">
                Aún no has agregado bloques de texto.
              </p>
            ) : (
              bodyEs.map((block, i) => {
                if (block.type === "columns") {
                  return (
                    <div
                      key={i}
                      className={`grid gap-5 ${previewColumnsClass(block.layout)}`}
                    >
                      {block.columns.map((col, ci) => (
                        <div key={ci} className="space-y-3">
                          {col.map((leaf, li) => renderPreviewLeaf(leaf, `${i}-${ci}-${li}`))}
                        </div>
                      ))}
                    </div>
                  );
                }
                return renderPreviewLeaf(block, i);
              })
            )}
          </div>

          <div className="mt-8 rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-5 py-4 text-xs leading-relaxed text-[#5A6B7E]">
            Galene acompaña, no diagnostica. Si te despiertas así casi todas las noches o te
            sientes muy cansada de día, vale la pena hablarlo con tu médica.
          </div>
        </article>
      </AdminPreviewModal>

      <ConfirmDialog
        open={deleteOpen}
        title={`¿Eliminar "${titleEs || post?.title || "esta publicación"}"?`}
        description="Esta acción es solo para propietarios y no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        loading={saving}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
