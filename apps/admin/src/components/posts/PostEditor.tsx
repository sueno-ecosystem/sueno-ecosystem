"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Circle,
  Clock,
  Columns2,
  ExternalLink,
  Eye,
  Film,
  GripVertical,
  ImageIcon,
  Monitor,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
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
  COLUMN_PRESETS,
  countImagesStatus,
  createEmptyLeaf,
  ensureBlocksAltText,
  extractFirstParagraphText,
  LEAF_BUTTONS,
  parseBlocks,
  RichTextBlocksEditor,
  type ColumnsRichTextBlock,
  type LeafRichTextBlock,
  type PaletteDragPayload,
  type RichTextBlock,
} from "@/components/posts/RichTextBlocksEditor";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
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

function blocksToPlainText(blocks: RichTextBlock[]): string {
  const parts: string[] = [];
  const collectLeaf = (b: LeafRichTextBlock) => {
    if (b.type === "list") {
      for (const item of b.items) {
        if (item.trim()) parts.push(`- ${item.trim()}`);
      }
      return;
    }
    if ("text" in b && typeof b.text === "string" && b.text.trim()) {
      parts.push(b.text.trim());
    }
  };
  for (const b of blocks) {
    if (b.type === "columns") {
      for (const col of b.columns) {
        for (const leaf of col) collectLeaf(leaf);
      }
    } else {
      collectLeaf(b);
    }
  }
  return parts.join("\n\n").slice(0, 7800);
}

function CanvasTextarea({
  value,
  onChange,
  placeholder,
  disabled,
  maxLength,
  autoFocus,
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
  autoFocus?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      autoFocus={autoFocus}
      disabled={disabled}
      maxLength={maxLength}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`resize-none overflow-hidden bg-transparent focus:outline-none ${className ?? ""}`}
    />
  );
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
  webBaseUrl = "https://galenesleep.com",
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
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Live builder UI state
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [cleanPreview, setCleanPreview] = useState(false);
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const [paletteDrag, setPaletteDrag] = useState<PaletteDragPayload | null>(null);
  const [coverUploadOpen, setCoverUploadOpen] = useState(false);
  const [customSeoOpen, setCustomSeoOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState<"draft" | "translate" | null>(null);

  // Spanish-first primary fields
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

  const [episodeNumber, setEpisodeNumber] = useState(
    initialPost?.episode_number !== null && initialPost?.episode_number !== undefined
      ? String(initialPost.episode_number)
      : ""
  );
  const [youtubeUrl, setYoutubeUrl] = useState(initialPost?.youtube_url ?? "");
  const [appleUrl, setAppleUrl] = useState(initialPost?.apple_podcasts_url ?? "");
  const [spotifyUrl, setSpotifyUrl] = useState(initialPost?.spotify_url ?? "");

  // SEO & Advanced fields (auto-filled by default!)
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

  // Auto-computed SEO values (so she never has to type SEO twice!)
  const firstParagraph = extractFirstParagraphText(bodyEs);
  const autoSeoTitle = (seoTitle.trim() || titleEs.trim() || "Nueva publicación").slice(0, 160);
  const autoSeoDescription = (
    seoDescription.trim() ||
    excerptEs.trim() ||
    firstParagraph ||
    "Diario de las 4am · Galene"
  ).slice(0, 320);
  const imgStatus = countImagesStatus(bodyEs);
  const pillarLabel =
    pillars.find((pl) => pl.slug === pillar)?.title_es ||
    pillars.find((pl) => pl.slug === pillar)?.title ||
    "";

  function addLeafBlock(blockType: LeafRichTextBlock["type"]) {
    setCleanPreview(false);
    setBodyEs((prev) => [...prev, createEmptyLeaf(blockType)]);
  }

  function addColumnsBlock(preset: ColumnsRichTextBlock) {
    setCleanPreview(false);
    setBodyEs((prev) => [...prev, preset]);
    setColumnsMenuOpen(false);
  }

  function buildPayload(
    targetStatus: "draft" | "scheduled" | "published" | "archived",
    publishedAtIso: string | null
  ) {
    const cleanTitleEs = titleEs.trim();
    const cleanExcerptEs = excerptEs.trim() || null;
    const cleanTitleEn = showEnglish && titleEn.trim() ? titleEn.trim() : cleanTitleEs;
    const cleanExcerptEn =
      showEnglish && excerptEn.trim() ? excerptEn.trim() : cleanExcerptEs;

    // Guarantee every uploaded image has meaningful alt text before saving
    const finalizedBodyEs = ensureBlocksAltText(bodyEs, cleanTitleEs);
    const finalizedBodyEn =
      showEnglish && bodyEn.length > 0
        ? ensureBlocksAltText(bodyEn, cleanTitleEn)
        : finalizedBodyEs;

    const computedSeoTitle = (seoTitle.trim() || cleanTitleEs).slice(0, 160) || null;
    const computedSeoDescription =
      (seoDescription.trim() || cleanExcerptEs || extractFirstParagraphText(finalizedBodyEs))
        .slice(0, 320) || null;

    const epNum = episodeNumber.trim() ? parseInt(episodeNumber.trim(), 10) : null;

    return {
      type,
      slug: effectiveSlug,
      title: cleanTitleEn,
      title_es: cleanTitleEs,
      excerpt: cleanExcerptEn,
      excerpt_es: cleanExcerptEs,
      body: finalizedBodyEn,
      body_es: finalizedBodyEs,
      cover_key: coverKey,
      pillar: pillar || null,
      access: membershipEnabled ? access : "free",
      pinned_this_week: pinnedThisWeek,
      status: targetStatus,
      published_at: publishedAtIso,
      seo_title: computedSeoTitle,
      seo_description: computedSeoDescription,
      video_id: type === "video" || type === "episode" ? videoId || null : null,
      episode_number:
        type === "episode" && epNum && Number.isFinite(epNum) && epNum > 0 ? epNum : null,
      youtube_url: type === "episode" ? youtubeUrl.trim() || null : null,
      apple_podcasts_url: type === "episode" ? appleUrl.trim() || null : null,
      spotify_url: type === "episode" ? spotifyUrl.trim() || null : null,
    };
  }

  async function ensureVideoIdForUpload(): Promise<string | null> {
    if (!canEdit) return null;
    if (videoId) return videoId;
    setErrorMsg(null);
    const res = await ensureInlineVideoDraftAction({
      title: titleEs.trim() || (type === "episode" ? "Nuevo episodio" : "Nuevo video"),
      pillar: pillar || pillars[0]?.slug || "environment",
      access: membershipEnabled ? access : "free",
    });
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo preparar la subida del video.");
      return null;
    }
    setVideoId(res.data.id);
    return res.data.id;
  }

  async function syncAttachedVideo(
    targetStatus: "draft" | "scheduled" | "published" | "archived"
  ) {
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
      setBodyEs(payload.body_es);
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
    setBodyEs(payload.body_es);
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

  async function runAiPost(mode: "draft" | "translate_and_seo") {
    if (!canEdit || aiBusy) return;
    setErrorMsg(null);
    setToast(null);
    if (mode === "draft" && aiPrompt.trim().length < 3) {
      setErrorMsg("Escribe una idea corta para que la IA redacte el borrador.");
      return;
    }
    const plainEs = blocksToPlainText(bodyEs) || excerptEs.trim() || titleEs.trim();
    if (mode === "translate_and_seo" && (!titleEs.trim() || !plainEs)) {
      setErrorMsg("Escribe al menos un título y contenido en español para traducir.");
      return;
    }

    setAiBusy(mode === "draft" ? "draft" : "translate");
    try {
      const res = await fetch("/api/ai/post", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "draft"
            ? {
                mode: "draft",
                prompt: aiPrompt.trim(),
                postType: type,
                pillar: pillarLabel || pillar,
              }
            : {
                mode: "translate_and_seo",
                titleEs: titleEs.trim(),
                excerptEs: excerptEs.trim() || undefined,
                bodyTextEs: plainEs,
              }
        ),
      });
      const json = (await res.json()) as {
        data?: {
          title_es?: string;
          excerpt_es?: string;
          body_es?: RichTextBlock[];
          title_en: string;
          excerpt_en: string;
          body_en: RichTextBlock[];
          seo_title: string;
          seo_description: string;
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "No se pudo generar el borrador.");
        return;
      }

      if (mode === "draft" && json.data.title_es) {
        setTitleEs(json.data.title_es);
        setExcerptEs(json.data.excerpt_es ?? "");
        if (json.data.body_es && json.data.body_es.length > 0) {
          setBodyEs(json.data.body_es);
        }
        if (!slugTouched) {
          setSlug(slugify(json.data.title_es));
        }
        setCleanPreview(false);
      }

      setTitleEn(json.data.title_en);
      setExcerptEn(json.data.excerpt_en);
      setBodyEn(json.data.body_en);
      setShowEnglish(true);
      setSeoTitle(json.data.seo_title);
      setSeoDescription(json.data.seo_description);
      setCustomSeoOpen(true);
      setToast(
        mode === "draft"
          ? "Borrador bilingüe (ES + EN) y SEO listos para revisar."
          : "Traducción al inglés y SEO generados."
      );
      if (mode === "draft") setAiOpen(false);
    } catch {
      setErrorMsg("No se pudo conectar con el asistente editorial.");
    } finally {
      setAiBusy(null);
    }
  }

  const isLive = post?.status === "published";
  const liveUrl = post ? `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${post.slug}` : null;

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-24 md:pb-12">
      {/* Top action bar */}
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

        {/* Desktop primary save / schedule / publish actions */}
        {canEdit && (
          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => setAiOpen((v) => !v)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition ${
                aiOpen
                  ? "border-accent bg-accent/15 text-fg"
                  : "border-border bg-bg-subtle text-fg hover:border-accent"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#8A6528]" />
              <span>Asistente IA</span>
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

      {/* Inline Schedule Popover */}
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

      {aiOpen && canEdit && (
        <div className="space-y-3 rounded-2xl border border-[#D8C5A0] bg-[#FBF8F3] p-4 text-[#1F2340]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#8A6528]" />
              <p className="text-xs font-semibold">Asistente editorial Galene (Gemini)</p>
            </div>
            <span className="text-[11px] text-[#5A6B7E]">
              Alineado con tu voz: serena, sin exclamaciones y sin diagnósticos.
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={1500}
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Cuéntale de qué quieres hablar hoy (ej. qué hacer a las 4am cuando despiertas por calor o mente acelerada)..."
            className="w-full rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#1F2340] placeholder:text-[#8E98A8] focus:border-[#B8893E] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={aiBusy !== null || aiPrompt.trim().length < 3}
              onClick={() => void runAiPost("draft")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E9CD92]" />
              <span>
                {aiBusy === "draft" ? "Escribiendo borrador…" : "Escribir borrador (ES + EN)"}
              </span>
            </button>
            <button
              type="button"
              disabled={aiBusy !== null || !titleEs.trim()}
              onClick={() => void runAiPost("translate_and_seo")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DDD5C7] bg-white px-3.5 text-xs font-medium text-[#1F2340] hover:border-[#B8893E] disabled:opacity-50"
            >
              <span>
                {aiBusy === "translate" ? "Traduciendo…" : "Traducir mi texto a inglés + SEO"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* STICKY TOP WEBSITE-BUILDER TOOLBAR */}
      <div className="sticky top-0 z-20 space-y-2 rounded-xl border border-border bg-bg/95 p-3 shadow-sm backdrop-blur-sm">
        {/* Row 1: Post Type + Viewport + Clean Preview */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-border bg-bg-subtle p-0.5">
              {(
                [
                  ["article", "Artículo"],
                  ["episode", "Podcast"],
                  ["video", "Video"],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setType(val)}
                  className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium transition ${
                    type === val
                      ? "bg-bg text-fg shadow-xs"
                      : "text-fg-muted hover:text-fg"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop / Mobile live canvas toggle */}
            <div className="hidden items-center gap-0.5 rounded-lg border border-border bg-bg-subtle p-0.5 sm:flex">
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition ${
                  viewport === "mobile"
                    ? "bg-bg font-medium text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Móvil</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition ${
                  viewport === "desktop"
                    ? "bg-bg font-medium text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Escritorio</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCleanPreview((v) => !v)}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition ${
                cleanPreview
                  ? "border-accent bg-accent/15 text-fg"
                  : "border-border bg-bg text-fg-muted hover:text-fg"
              }`}
            >
              {cleanPreview ? (
                <>
                  <Pencil className="h-3.5 w-3.5 text-accent" />
                  <span>Seguir editando</span>
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  <span>Vista limpia</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Row 2: TOP Block Palette (click OR drag onto the page!) */}
        {canEdit && !cleanPreview && (
          <div className="space-y-2 border-t border-border/70 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-fg-muted">
                Arrastra o haz clic:
              </span>
              {LEAF_BUTTONS.map(({ type: bt, label }) => (
                <button
                  key={bt}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    const payload: PaletteDragPayload = { kind: "palette-leaf", blockType: bt };
                    setPaletteDrag(payload);
                    e.dataTransfer.effectAllowed = "copy";
                    e.dataTransfer.setData("text/plain", JSON.stringify(payload));
                  }}
                  onDragEnd={() => setPaletteDrag(null)}
                  onClick={() => addLeafBlock(bt)}
                  title="Haz clic para agregar al final o arrastra al lugar exacto"
                  className="inline-flex min-h-[32px] cursor-grab items-center gap-1 rounded-md border border-border bg-bg-subtle/60 px-2.5 py-1 text-xs text-fg hover:border-accent hover:bg-bg active:cursor-grabbing"
                >
                  <GripVertical className="h-3 w-3 text-fg-muted" />
                  <Plus className="h-3 w-3 text-accent" />
                  <span>{label}</span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setColumnsMenuOpen((v) => !v)}
                aria-expanded={columnsMenuOpen}
                className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  columnsMenuOpen
                    ? "border-accent bg-accent/15 text-fg"
                    : "border-accent/40 bg-accent/5 text-fg hover:border-accent"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5 text-accent" />
                <span>+ Columnas</span>
              </button>
            </div>

            {columnsMenuOpen && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/5 p-2">
                <span className="mr-1 text-[11px] font-medium text-fg-muted">
                  Arrastra o elige diseño:
                </span>
                {COLUMN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      const payload: PaletteDragPayload = {
                        kind: "palette-columns",
                        presetId: preset.id,
                      };
                      setPaletteDrag(payload);
                      e.dataTransfer.effectAllowed = "copy";
                      e.dataTransfer.setData("text/plain", JSON.stringify(payload));
                    }}
                    onDragEnd={() => {
                      setPaletteDrag(null);
                      setColumnsMenuOpen(false);
                    }}
                    onClick={() => addColumnsBlock(preset.build())}
                    title="Haz clic o arrastra directamente a la página"
                    className="inline-flex min-h-[30px] cursor-grab items-center gap-1 rounded-md border border-border bg-bg px-2.5 py-1 text-xs text-fg hover:border-accent active:cursor-grabbing"
                  >
                    <GripVertical className="h-3 w-3 text-fg-muted" />
                    <Plus className="h-3 w-3 text-accent" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* LIVE GALENE PAGE CANVAS (WYSIWYG Website Builder) */}
      <div className="flex justify-center">
        <div
          className={`@container w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] shadow-lg transition-all ${
            viewport === "mobile" ? "max-w-[390px]" : "max-w-[920px]"
          }`}
        >
          {/* Mini Galene site header */}
          <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FBF8F3] px-5 py-3">
            <span className="text-[11px] font-semibold tracking-[0.26em] text-[#1F2340]">
              GALENE
            </span>
            <span className="text-[11px] text-[#5A6B7E]">
              {cleanPreview ? "Vista limpia · " : "Editando en vivo · "}
              {viewport === "mobile" ? "Móvil" : "Escritorio"}
            </span>
          </div>

          <article className="mx-auto max-w-[680px] space-y-5 px-5 py-7 sm:px-8 sm:py-9">
            {/* Topic + Type + Episode Number Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {cleanPreview ? (
                <>
                  {pillarLabel && (
                    <span className="rounded-full bg-[#EFE7D9] px-3 py-1 text-[11px] font-medium text-[#6B5430]">
                      {pillarLabel}
                    </span>
                  )}
                  <span className="rounded-full border border-[#E6E0D6] px-2.5 py-0.5 text-[11px] text-[#5A6B7E]">
                    {type === "episode" ? "Podcast" : type === "video" ? "Video" : "Artículo"}
                  </span>
                </>
              ) : (
                <>
                  <select
                    aria-label="Tema"
                    value={pillar}
                    onChange={(e) => setPillar(e.target.value)}
                    disabled={!canEdit}
                    className="rounded-full bg-[#EFE7D9] px-3 py-1 text-[12px] font-medium text-[#6B5430] focus:outline-none focus:ring-2 focus:ring-[#B8893E]"
                  >
                    <option value="">Sin tema</option>
                    {pillars.map((pl) => (
                      <option key={pl.slug} value={pl.slug}>
                        {pl.title_es || pl.title}
                      </option>
                    ))}
                  </select>
                  <span className="rounded-full border border-[#E6E0D6] px-2.5 py-0.5 text-[11px] text-[#5A6B7E]">
                    {type === "episode" ? "Podcast" : type === "video" ? "Video" : "Artículo"}
                  </span>
                  {type === "episode" && (
                    <label className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D6] bg-white px-2.5 py-0.5 text-[11px] text-[#5A6B7E]">
                      <span>Ep. #</span>
                      <input
                        type="number"
                        min={1}
                        value={episodeNumber}
                        onChange={(e) => setEpisodeNumber(e.target.value)}
                        disabled={!canEdit}
                        placeholder="12"
                        className="w-10 bg-transparent font-medium text-[#1F2340] focus:outline-none"
                      />
                    </label>
                  )}
                </>
              )}
            </div>

            {/* Live Serif Title */}
            {cleanPreview ? (
              <h1 className="break-words font-serif text-3xl leading-[1.08] text-[#1F2340] @md:text-4xl">
                {type === "episode" && episodeNumber
                  ? `Ep. ${episodeNumber} · ${titleEs || "Sin título"}`
                  : titleEs || "Sin título"}
              </h1>
            ) : (
              <CanvasTextarea
                autoFocus={!post}
                disabled={!canEdit}
                maxLength={200}
                value={titleEs}
                onChange={setTitleEs}
                placeholder="Escribe el título de tu publicación…"
                className="w-full break-words font-serif text-3xl leading-[1.08] text-[#1F2340] placeholder:text-[#B8B2A6] @md:text-4xl"
              />
            )}

            {/* Live Subtitle / Excerpt */}
            {cleanPreview ? (
              excerptEs.trim() ? (
                <p className="break-words text-[15px] leading-relaxed text-[#5A6B7E]">
                  {excerptEs}
                </p>
              ) : null
            ) : (
              <CanvasTextarea
                disabled={!canEdit}
                maxLength={600}
                value={excerptEs}
                onChange={setExcerptEs}
                placeholder="Resumen corto (opcional — también se usa automáticamente para Google)…"
                className="w-full break-words text-[15px] leading-relaxed text-[#5A6B7E] placeholder:text-[#A3AAB5]"
              />
            )}

            {/* Hero Cover Image Slot */}
            {coverUrl ? (
              <div className="space-y-2">
                <div className="relative overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverUrl}
                    alt={titleEs || "Portada"}
                    className="max-h-[380px] w-full object-cover"
                  />
                  {canEdit && !cleanPreview && (
                    <div className="absolute right-3 top-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCoverUploadOpen((v) => !v)}
                        className="rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 px-2.5 py-1 text-[11px] font-medium text-[#1F2340] shadow-sm backdrop-blur-xs hover:border-[#B8893E]"
                      >
                        Cambiar portada
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setCoverKey(null);
                          setCoverUploadOpen(false);
                          if (post) {
                            await updatePostAction(post.id, { cover_key: null });
                            setToast("Portada eliminada.");
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 px-2.5 py-1 text-[11px] text-[#5A6B7E] shadow-sm backdrop-blur-xs hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  )}
                </div>

                {coverUploadOpen && canEdit && !cleanPreview && (
                  <div className="rounded-xl border border-[#E6E0D6] bg-white p-3">
                    <MediaUploadField
                      kind="post_cover"
                      entityId={uploadEntityId}
                      accept="image/*"
                      label="Reemplazar portada"
                      hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
                      currentKey={coverKey}
                      disabled={!canEdit}
                      onUploaded={async (res) => {
                        setCoverKey(res.key);
                        setCoverUploadOpen(false);
                        if (post) {
                          await updatePostAction(post.id, { cover_key: res.key });
                          setToast("Portada actualizada.");
                        }
                      }}
                    />
                  </div>
                )}
              </div>
            ) : !cleanPreview && canEdit ? (
              coverUploadOpen ? (
                <div className="space-y-2 rounded-2xl border border-dashed border-[#D8CBB8] bg-white/80 p-4">
                  <MediaUploadField
                    kind="post_cover"
                    entityId={uploadEntityId}
                    accept="image/*"
                    label="Imagen de portada (opcional)"
                    hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
                    currentKey={coverKey}
                    disabled={!canEdit}
                    onUploaded={async (res) => {
                      setCoverKey(res.key);
                      setCoverUploadOpen(false);
                      if (post) {
                        await updatePostAction(post.id, { cover_key: res.key });
                        setToast("Portada actualizada.");
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setCoverUploadOpen(false)}
                    className="text-[11px] text-[#5A6B7E] hover:text-[#1F2340]"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCoverUploadOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D8CBB8] bg-[#F3EBDD]/40 py-4 text-xs font-medium text-[#6B5430] transition hover:border-[#B8893E] hover:bg-[#F3EBDD]/70"
                >
                  <ImageIcon className="h-4 w-4 text-[#B8893E]" />
                  <span>+ Agregar imagen de portada arriba (opcional)</span>
                </button>
              )
            ) : null}

            {/* Live Video / Episode Player Frame */}
            {(type === "video" || type === "episode") &&
              (cleanPreview ? (
                inlineVideoKey ? (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#E6E0D6] bg-[#161A31] px-5 py-4 text-xs text-[#F6F1E9]">
                    <Film className="h-4 w-4 text-[#C59B43]" />
                    <span>Video listo para reproducirse en el sitio</span>
                  </div>
                ) : null
              ) : (
                <div className="space-y-3 rounded-2xl border border-[#2B3050]/20 bg-[#161A31] p-4 text-[#F6F1E9]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Film className="h-4 w-4 text-[#C59B43]" />
                      <p className="text-xs font-semibold">
                        {type === "video"
                          ? "Video de la publicación"
                          : "Video / audio del podcast (opcional)"}
                      </p>
                    </div>
                    {videos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPickExistingVideo((v) => !v)}
                        className="text-[11px] font-medium text-[#C59B43] hover:underline"
                      >
                        {pickExistingVideo
                          ? "Subir un video nuevo"
                          : "O elegir un video ya subido"}
                      </button>
                    )}
                  </div>

                  {pickExistingVideo ? (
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
                      className="h-10 w-full rounded-md border border-white/15 bg-white/10 px-3 text-sm text-[#F6F1E9]"
                    >
                      <option value="" className="text-[#1F2340]">
                        Seleccionar video existente…
                      </option>
                      {videos.map((v) => (
                        <option key={v.id} value={v.id} className="text-[#1F2340]">
                          {v.title_es || v.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="rounded-xl bg-[#FBF8F3] p-3 text-[#1F2340]">
                      <VideoUploadField
                        videoId={videoId || null}
                        onEnsureVideoId={ensureVideoIdForUpload}
                        access={membershipEnabled ? access : "free"}
                        currentKey={inlineVideoKey}
                        disabled={!canEdit}
                        onUploaded={async ({ key, durationSeconds, videoId: activeId }) => {
                          setVideoId(activeId);
                          setInlineVideoKey(key);
                          setInlineDuration(durationSeconds);
                          await syncInlineVideoAction({
                            videoId: activeId,
                            video_key: key,
                            duration_seconds: durationSeconds,
                          });
                          setToast("Video subido y listo.");
                        }}
                        onPosterCaptured={async (posterKey, activeId) => {
                          setVideoId(activeId);
                          setInlinePosterKey(posterKey);
                          await syncInlineVideoAction({
                            videoId: activeId,
                            poster_key: posterKey,
                          });
                          setToast("Portada del video capturada automáticamente.");
                        }}
                      />
                    </div>
                  )}

                  {videoId && seriesList.length > 0 && (
                    <div className="space-y-1 border-t border-white/10 pt-2.5">
                      <label className="block text-[11px] text-[#C7CDD8]">
                        Serie en Aprende (opcional)
                      </label>
                      <select
                        value={seriesId}
                        onChange={(e) => setSeriesId(e.target.value)}
                        disabled={!canEdit}
                        className="h-9 w-full rounded-md border border-white/15 bg-white/10 px-3 text-xs text-[#F6F1E9]"
                      >
                        <option value="" className="text-[#1F2340]">
                          Sin serie (video suelto)
                        </option>
                        {seriesList.map((s) => (
                          <option key={s.id} value={s.id} className="text-[#1F2340]">
                            {s.title_es || s.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ))}

            {/* Episode Platform Links */}
            {type === "episode" &&
              (cleanPreview ? (
                youtubeUrl || appleUrl || spotifyUrl ? (
                  <div className="flex flex-wrap gap-2">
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
                ) : null
              ) : (
                <div className="grid gap-2 rounded-xl border border-[#E6E0D6] bg-white/75 p-3 @md:grid-cols-3">
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="Enlace YouTube"
                    className="h-9 rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#1F2340]"
                  />
                  <input
                    type="url"
                    value={appleUrl}
                    onChange={(e) => setAppleUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="Enlace Apple Podcasts"
                    className="h-9 rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#1F2340]"
                  />
                  <input
                    type="url"
                    value={spotifyUrl}
                    onChange={(e) => setSpotifyUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="Enlace Spotify"
                    className="h-9 rounded-md border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#1F2340]"
                  />
                </div>
              ))}

            {/* LIVE BLOCKS & COLUMNS CANVAS */}
            <div className="pt-1">
              <RichTextBlocksEditor
                blocks={bodyEs}
                uploadEntityId={uploadEntityId}
                disabled={!canEdit}
                canvasMode
                cleanPreview={cleanPreview}
                hideToolbar
                defaultAltFallback={titleEs}
                externalDrag={paletteDrag}
                onExternalDragEnd={() => {
                  setPaletteDrag(null);
                  setColumnsMenuOpen(false);
                }}
                onChange={setBodyEs}
              />
            </div>

            {/* Galene editorial footer note */}
            <div className="mt-8 rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-5 py-4 text-xs leading-relaxed text-[#5A6B7E]">
              Galene acompaña, no diagnostica. Si te despiertas así casi todas las noches o te
              sientes muy cansada de día, vale la pena hablarlo con tu médica.
            </div>
          </article>
        </div>
      </div>

      {/* AUTOMATIC SEO & VISIBILITY CARD (Zero busywork — auto-filled!) */}
      <div className="mx-auto max-w-[920px] space-y-4 rounded-xl border border-border bg-bg p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Search className="h-4 w-4 text-accent" />
            <p className="text-xs font-semibold text-fg">Google, SEO y accesibilidad</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              <span>Se llena automáticamente</span>
            </span>
            {imgStatus.total > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <Check className="h-3 w-3" />
                <span>
                  {imgStatus.total === 1
                    ? "1 imagen con Alt listo"
                    : `${imgStatus.total} imágenes con Alt listo`}
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCustomSeoOpen((v) => !v)}
            className="text-xs font-medium text-accent hover:underline"
          >
            {customSeoOpen ? "Ocultar ajustes SEO" : "Personalizar SEO (opcional)"}
          </button>
        </div>

        {/* Live Google Search Snippet Preview */}
        <div className="rounded-lg border border-border bg-bg-subtle/40 p-3.5 space-y-0.5">
          <p className="truncate font-mono text-[11px] text-fg-muted">
            {webBaseUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/comunidad/{effectiveSlug}
          </p>
          <p className="truncate text-sm font-medium text-blue-600 dark:text-blue-400">
            {autoSeoTitle} · Galene
          </p>
          <p className="line-clamp-2 text-xs text-fg-muted">{autoSeoDescription}</p>
        </div>

        {customSeoOpen && (
          <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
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
              <label className="block text-xs font-medium text-fg">
                Título para Google (SEO)
              </label>
              <input
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                disabled={!canEdit}
                maxLength={160}
                placeholder={`Automático: ${titleEs || "título de la publicación"}`}
                className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-medium text-fg">
                Descripción para Google (SEO)
              </label>
              <input
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                disabled={!canEdit}
                maxLength={320}
                placeholder={`Automático: ${autoSeoDescription.slice(0, 80)}…`}
                className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
              />
            </div>
          </div>
        )}

        {/* Pin toggle + optional Access */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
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

      {/* Collapsed Advanced Section (English version, History, Archive/Delete) */}
      <div className="mx-auto max-w-[920px]">
        <AdvancedSection
          title="Opciones avanzadas"
          description="Versión en inglés, historial de cambios, archivar o eliminar."
        >
          <div className="space-y-3">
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
                    defaultAltFallback={titleEn || titleEs}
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
      </div>

      {/* Sticky mobile action bar */}
      {canEdit && (
        <div className="admin-mobile-bar flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAiOpen((v) => !v)}
            aria-label="Asistente IA"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border px-3 text-fg ${
              aiOpen ? "border-accent bg-accent/15" : "border-border bg-bg"
            }`}
          >
            <Sparkles className="h-4 w-4 text-[#8A6528]" />
          </button>
          <button
            type="button"
            onClick={() => setCleanPreview((v) => !v)}
            aria-label={cleanPreview ? "Seguir editando" : "Vista limpia"}
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border px-3 text-fg ${
              cleanPreview ? "border-accent bg-accent/15" : "border-border bg-bg"
            }`}
          >
            {cleanPreview ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
