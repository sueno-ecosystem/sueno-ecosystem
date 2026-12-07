"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Camera, Check, Circle, ShieldCheck } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import {
  approveVideoAction,
  toggleVideoTagAction,
  updateVideoAction,
} from "@/app/actions/admin";
import { formatDateTime, formatDuration, publicMediaUrl, slugify } from "@/lib/format";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MediaUploadField } from "@/components/MediaUploadField";
import { VideoUploadField } from "@/components/videos/VideoUploadField";
import { StatusBadge } from "@/components/StatusBadge";

type VideoRow = Database["public"]["Tables"]["videos"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type TriggerTagRow = Database["public"]["Tables"]["trigger_tags"]["Row"];

const videoFormSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  slug: z.string().min(1, "Slug is required").max(100),
  summary: z.string().max(2000).nullable().optional(),
  pillar: z.string().min(1),
  access: z.enum(["free", "members"]),
  sort: z.coerce.number().int().min(0),
  title_es: z.string().max(200).nullable().optional(),
  summary_es: z.string().max(2000).nullable().optional(),
});

type VideoFormValues = z.infer<typeof videoFormSchema>;

const TABS = ["Details", "Spanish", "Media", "Tags", "Review", "History"] as const;
type Tab = (typeof TABS)[number];

export function VideoEditor({
  initialVideo,
  pillars,
  triggerTags,
  initialTagSlugs,
  role,
  membershipEnabled = false,
}: {
  initialVideo: VideoRow;
  pillars: PillarRow[];
  triggerTags: TriggerTagRow[];
  initialTagSlugs: string[];
  role: AdminRole;
  membershipEnabled?: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const canApprove = role === "owner" || role === "reviewer";

  const [video, setVideo] = useState<VideoRow>(initialVideo);
  const [tab, setTab] = useState<Tab>("Details");
  const [selectedTags, setSelectedTags] = useState<Set<string>>(() => new Set(initialTagSlugs));
  const [saveState, setSaveState] = useState<"saved" | "saving" | "dirty" | "error">("saved");
  const [toast, setToast] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [makePublicOpen, setMakePublicOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [capturingFrame, setCapturingFrame] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewRefreshCount, setPreviewRefreshCount] = useState(0);
  const videoElRef = useRef<HTMLVideoElement>(null);
  const isOwner = role === "owner";

  const form = useForm<VideoFormValues>({
    resolver: zodResolver(videoFormSchema) as never,
    defaultValues: {
      title: initialVideo.title,
      slug: initialVideo.slug,
      summary: initialVideo.summary ?? "",
      pillar: initialVideo.pillar,
      access: initialVideo.access === "free" ? "free" : "members",
      sort: initialVideo.sort,
      title_es: initialVideo.title_es ?? "",
      summary_es: initialVideo.summary_es ?? "",
    },
  });

  const isDirty = form.formState.isDirty;

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty) {
        e.preventDefault();
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const posterUrl = publicMediaUrl(video.poster_key);

  useEffect(() => {
    let active = true;
    async function loadPreview() {
      if (!video.video_key) {
        setPreviewUrl(null);
        setPreviewError(null);
        return;
      }
      setPreviewError(null);
      try {
        const res = await fetch(`/api/media/preview?videoId=${encodeURIComponent(video.id)}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!active) return;
        if (!res.ok || !data.url) {
          setPreviewUrl(null);
          setPreviewError(data.error ?? "Preview unavailable.");
          return;
        }
        setPreviewUrl(data.url);
      } catch {
        if (active) setPreviewError("Failed to load preview URL.");
      }
    }
    void loadPreview();
    return () => {
      active = false;
    };
  }, [video.id, video.video_key, video.access, previewRefreshCount]);

  const hasVideo = Boolean(video.video_key);
  const hasPoster = Boolean(video.poster_key);
  const medicalOk = !video.needs_medical_review || Boolean(video.reviewed_at);
  const publishReady = hasVideo && hasPoster && medicalOk;

  const groupedTags = useMemo(() => {
    const map = new Map<string, TriggerTagRow[]>();
    for (const t of triggerTags) {
      const list = map.get(t.pillar) ?? [];
      list.push(t);
      map.set(t.pillar, list);
    }
    return map;
  }, [triggerTags]);

  async function saveFields(patch: Partial<VideoRow>) {
    if (!canEdit) return;
    setSaveState("saving");
    setToast(null);
    const res = await updateVideoAction(video.id, patch);

    if (res.error || !res.data) {
      setSaveState("error");
      setToast(res.error ?? "Failed to save video.");
      return;
    }
    setVideo(res.data);
    setSaveState("saved");
    router.refresh();
  }

  async function onSubmitForm(values: VideoFormValues) {
    if (!canEdit) return;
    await saveFields({
      title: values.title.trim(),
      slug: slugify(values.slug) || values.slug.trim(),
      summary: values.summary?.trim() || null,
      pillar: values.pillar,
      sort: values.sort,
      title_es: values.title_es?.trim() || null,
      summary_es: values.summary_es?.trim() || null,
    });
    form.reset({ ...values, access: video.access === "free" ? "free" : "members" });
  }

  async function applyAccessChange(nextAccess: "free" | "members") {
    if (!canEdit || nextAccess === video.access) return;
    setBusyAction(true);
    setToast(null);
    try {
      const res = await fetch(`/api/videos/${video.id}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access: nextAccess }),
      });
      const data = (await res.json()) as { video?: VideoRow; moved?: boolean; error?: string };
      if (!res.ok || !data.video) {
        throw new Error(data.error ?? "Failed to update video access.");
      }
      setVideo(data.video);
      form.setValue("access", nextAccess, { shouldDirty: false });
      setPreviewRefreshCount((c) => c + 1);
      setToast(
        data.moved
          ? `Access changed to ${nextAccess} and video moved to ${nextAccess === "members" ? "galene-members" : "galene-media"}.`
          : `Access changed to ${nextAccess}.`
      );
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update video access.");
      form.setValue("access", video.access === "free" ? "free" : "members", { shouldDirty: false });
    } finally {
      setBusyAction(false);
      setMakePublicOpen(false);
    }
  }

  async function toggleTag(slug: string) {
    if (!canEdit) return;
    const next = new Set(selectedTags);
    const add = !next.has(slug);
    if (add) next.add(slug);
    else next.delete(slug);
    setSelectedTags(next);
    const res = await toggleVideoTagAction(video.id, slug, add);
    if (res.error) setToast(res.error);
  }

  async function approveVideo() {
    if (!canApprove) return;
    setBusyAction(true);
    setToast(null);
    const res = await approveVideoAction(video.id);
    if (res.error) {
      setToast(res.error);
      setBusyAction(false);
      return;
    }
    if (res.data) setVideo(res.data);
    setBusyAction(false);
    setToast("Medical review approved.");
    router.refresh();
  }

  async function changeStatus(nextStatus: "draft" | "review" | "published" | "archived") {
    if (!canEdit) return;
    setBusyAction(true);
    await saveFields({ status: nextStatus });
    setBusyAction(false);
    setArchiveOpen(false);
  }

  async function handleDeleteVideo() {
    if (!isOwner) return;
    setBusyAction(true);
    setToast(null);
    try {
      const res = await fetch(`/api/videos/${video.id}`, { method: "DELETE" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to delete video.");
      router.push("/videos");
      router.refresh();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to delete video.");
      setBusyAction(false);
      setDeleteOpen(false);
    }
  }

  async function captureFrameAsPoster() {
    const el = videoElRef.current;
    if (!el || !canEdit) return;
    setCapturingFrame(true);
    setToast(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = el.videoWidth || 1280;
      canvas.height = el.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );
      if (!blob) throw new Error("Failed to capture frame (CORS may block tainted canvas).");

      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "poster",
          entityId: video.id,
          contentType: "image/jpeg",
          sizeBytes: blob.size,
        }),
      });
      const presignData = (await presignRes.json()) as {
        uploadUrl?: string;
        key?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignData.uploadUrl || !presignData.key) {
        throw new Error(presignData.error ?? "Media storage not configured");
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: blob,
      });
      if (!putRes.ok) throw new Error(`Poster upload failed (${putRes.status})`);

      await saveFields({ poster_key: presignData.key });
      setToast("Poster captured from video.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not capture frame.");
    } finally {
      setCapturingFrame(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1.5">
          <Link
            href="/videos"
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Videos</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight">{video.title}</h1>
            <StatusBadge status={video.status} />
            <span className="text-xs text-fg-muted">
              {saveState === "saving"
                ? "Saving…"
                : isDirty
                ? "Unsaved changes"
                : saveState === "error"
                ? "Save failed"
                : "Saved"}
            </span>
          </div>
          <p className="font-mono text-xs text-fg-muted">
            {video.slug} · {formatDuration(video.duration_seconds)} · Updated {formatDateTime(video.updated_at)}
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {video.status === "draft" && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void changeStatus("review")}
                className="rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium text-fg hover:bg-bg-muted"
              >
                Submit for review
              </button>
            )}

            {video.status !== "published" && (
              <button
                type="button"
                disabled={busyAction || !publishReady}
                onClick={() => void changeStatus("published")}
                title={publishReady ? "Publish video" : "Complete publish checklist below first"}
                className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Publish
              </button>
            )}

            {video.status !== "archived" && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => setArchiveOpen(true)}
                className="rounded-md border border-border bg-bg px-3 py-1.5 text-xs font-medium text-fg-muted hover:bg-bg-muted hover:text-fg"
              >
                Archive
              </button>
            )}
          </div>
        )}
      </div>

      {/* Publish checklist */}
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-bg-subtle px-4 py-2.5 text-xs">
        <span className="font-medium text-fg-muted">Publish checklist:</span>
        <span className="inline-flex items-center gap-1.5">
          {hasVideo ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Circle className="h-3.5 w-3.5 text-fg-muted" />
          )}
          Video uploaded
        </span>
        <span className="inline-flex items-center gap-1.5">
          {hasPoster ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Circle className="h-3.5 w-3.5 text-fg-muted" />
          )}
          Poster uploaded
        </span>
        <span className="inline-flex items-center gap-1.5">
          {medicalOk ? (
            <Check className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <Circle className="h-3.5 w-3.5 text-amber-500" />
          )}
          {video.needs_medical_review ? "Medical review approved" : "Medical review not required"}
        </span>
      </div>

      {toast && (
        <div className="rounded-md border border-border bg-bg-subtle px-3 py-2 text-xs text-fg">
          {toast}
        </div>
      )}

      {/* Tabs */}
      <div className="admin-tabs-scroll gap-1 border-b border-border">
        {TABS.filter(
          (t) => t !== "Review" || video.pillar === "medications" || video.needs_medical_review
        ).map((t) => {
          const labels: Record<Tab, string> = {
            Details: "Detalles",
            Spanish: "Español",
            Media: "Video y portada",
            Tags: "Etiquetas",
            Review: "Revisión médica",
            History: "Historial",
          };
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors sm:px-3 sm:py-2 sm:text-xs ${
                tab === t
                  ? "border-accent text-fg"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              {labels[t]}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {(tab === "Details" || tab === "Spanish") && (
        <form
          onSubmit={form.handleSubmit(onSubmitForm)}
          className="space-y-6 rounded-lg border border-border bg-bg-subtle p-6 sm:p-8"
        >
          {tab === "Details" && (
            <>
              <div className="border-b border-border pb-4">
                <h2 className="text-sm font-semibold text-fg">Lesson details</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Title, URL slug, and summary shown in the Learn tab.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">Título</label>
                <input
                  {...form.register("title")}
                  disabled={!canEdit}
                  className="h-11 w-full rounded-md border border-border bg-bg px-3.5 text-base text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60 md:h-10 md:text-sm"
                />
                <p className="text-[11px] text-fg-muted">
                  Título principal de la lección en la biblioteca.
                </p>
              </div>

              <AdvancedSection
                title="Opciones avanzadas"
                description="Enlace personalizado (slug)."
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-fg">Enlace (slug)</label>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          form.setValue("slug", slugify(form.getValues("title")), { shouldDirty: true })
                        }
                        className="text-[11px] font-medium text-accent hover:underline"
                      >
                        Generar desde el título
                      </button>
                    )}
                  </div>
                  <input
                    {...form.register("slug")}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3.5 font-mono text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                  />
                </div>
              </AdvancedSection>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">Summary</label>
                <textarea
                  rows={4}
                  {...form.register("summary")}
                  disabled={!canEdit}
                  className="min-h-[104px] w-full rounded-md border border-border bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                />
              </div>

              <div className="border-t border-border pt-6">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  Classification & access
                </h3>
                <div className="mt-4 grid gap-5 sm:grid-cols-3">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-fg">Pillar</label>
                    <select
                      {...form.register("pillar")}
                      disabled={!canEdit}
                      className="h-10 w-full rounded-md border border-border bg-bg px-3.5 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                    >
                      {pillars.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {membershipEnabled && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-fg">Access &amp; bucket</label>
                      <select
                        value={video.access === "free" ? "free" : "members"}
                        disabled={!canEdit || busyAction || (video.access === "members" && !isOwner)}
                        onChange={(e) => {
                          const next = e.target.value as "free" | "members";
                          if (next === video.access) return;
                          if (video.access === "members" && next === "free") {
                            setMakePublicOpen(true);
                          } else {
                            void applyAccessChange(next);
                          }
                        }}
                        className="h-10 w-full rounded-md border border-border bg-bg px-3.5 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                      >
                        <option value="members">Members only (galene-members)</option>
                        <option value="free" disabled={video.access === "members" && !isOwner}>
                          Free preview (galene-media){video.access === "members" && !isOwner ? " — owner only" : ""}
                        </option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-fg">Sort order</label>
                    <input
                      type="number"
                      {...form.register("sort")}
                      disabled={!canEdit}
                      className="h-10 w-full rounded-md border border-border bg-bg px-3.5 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "Spanish" && (
            <>
              <div className="border-b border-border pb-4">
                <h2 className="text-sm font-semibold text-fg">Spanish localization</h2>
                <p className="mt-1 text-xs text-fg-muted">
                  Optional Spanish copy shown when the device language is Spanish.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">Title (ES)</label>
                <input
                  {...form.register("title_es")}
                  disabled={!canEdit}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3.5 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">Summary (ES)</label>
                <textarea
                  rows={4}
                  {...form.register("summary_es")}
                  disabled={!canEdit}
                  className="min-h-[104px] w-full rounded-md border border-border bg-bg px-3.5 py-2.5 text-sm leading-relaxed text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-60"
                />
              </div>
              <div className="rounded-md border border-border bg-bg px-4 py-3 text-xs text-fg-muted">
                Spanish captions key:{" "}
                <span className="font-mono text-fg">{video.captions_es_key ?? "Not uploaded"}</span>{" "}
                (upload in the Media tab).
              </div>
            </>
          )}

          {canEdit && (
            <div className="flex justify-end border-t border-border pt-5">
              <button
                type="submit"
                disabled={saveState === "saving"}
                className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
              >
                Save changes
              </button>
            </div>
          )}
        </form>
      )}

      {tab === "Media" && (
        <div className="space-y-6 rounded-lg border border-border bg-bg-subtle p-5">
          <VideoUploadField
            videoId={video.id}
            access={video.access === "free" ? "free" : "members"}
            currentKey={video.video_key}
            disabled={!canEdit}
            onUploaded={async ({ key, durationSeconds }) => {
              await saveFields({
                video_key: key,
                ...(durationSeconds ? { duration_seconds: durationSeconds } : {}),
              });
              setPreviewRefreshCount((c) => c + 1);
            }}
            onPosterCaptured={async (posterKey) => {
              await saveFields({ poster_key: posterKey });
              setToast("Poster captured from selected frame.");
            }}
          />

          {previewError && (
            <p className="text-xs text-amber-600 dark:text-amber-400">{previewError}</p>
          )}

          {previewUrl && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-fg-muted">
                <span>
                  Admin preview ({video.access === "members" ? "signed private URL" : "public URL"})
                </span>
              </div>
              <video
                ref={videoElRef}
                src={previewUrl}
                controls
                crossOrigin="anonymous"
                onError={() => {
                  // Refresh signed URL once if expired (403)
                  if (video.access === "members" && previewRefreshCount < 2) {
                    setPreviewRefreshCount((c) => c + 1);
                  }
                }}
                className="max-h-72 w-full rounded-md border border-border bg-black"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={captureFrameAsPoster}
                  disabled={capturingFrame}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-border bg-bg px-3.5 py-2 text-sm font-medium text-fg hover:bg-bg-muted disabled:opacity-60 sm:min-h-0 sm:w-auto sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span>{capturingFrame ? "Capturando…" : "Usar este cuadro"}</span>
                </button>
              )}
            </div>
          )}

          <MediaUploadField
            kind="poster"
            entityId={video.id}
            accept="image/jpeg,image/png,image/webp"
            label="Poster image"
            hint="JPG, PNG, or WebP · max 5 MB"
            currentKey={video.poster_key}
            disabled={!canEdit}
            onUploaded={async (res) => {
              await saveFields({ poster_key: res.key });
            }}
          />

          {posterUrl && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-fg-muted">Poster preview</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={posterUrl}
                alt={video.title}
                className="h-36 rounded-md border border-border object-cover"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <MediaUploadField
              kind="captions_en"
              entityId={video.id}
              accept=".vtt,text/vtt"
              label="Captions (English .vtt)"
              hint="WebVTT file"
              currentKey={video.captions_key}
              disabled={!canEdit}
              onUploaded={async (res) => {
                await saveFields({ captions_key: res.key });
              }}
            />
            <MediaUploadField
              kind="captions_es"
              entityId={video.id}
              accept=".vtt,text/vtt"
              label="Captions (Spanish .vtt)"
              hint="WebVTT file"
              currentKey={video.captions_es_key}
              disabled={!canEdit}
              onUploaded={async (res) => {
                await saveFields({ captions_es_key: res.key });
              }}
            />
          </div>
        </div>
      )}

      {tab === "Tags" && (
        <div className="space-y-4 rounded-lg border border-border bg-bg-subtle p-5">
          <p className="text-xs text-fg-muted">
            Link trigger tags to this lesson. Changes save immediately.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from(groupedTags.entries()).map(([pillar, tags]) => (
              <div key={pillar} className="rounded-md border border-border bg-bg p-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-fg-muted">
                  {pillar}
                </p>
                <div className="space-y-1.5">
                  {tags.map((t) => (
                    <label key={t.slug} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedTags.has(t.slug)}
                        disabled={!canEdit}
                        onChange={() => void toggleTag(t.slug)}
                        className="accent-accent"
                      />
                      <span className="text-fg">{t.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "Review" && (
        <div className="space-y-4 rounded-lg border border-border bg-bg-subtle p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-fg">Medical & clinical review</p>
              <p className="text-xs text-fg-muted">
                Videos in the Medications pillar always require approval from an owner or reviewer.
                Editing reviewed content clears approval automatically.
              </p>
            </div>
            {canApprove && (
              <button
                type="button"
                onClick={approveVideo}
                disabled={busyAction}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Approve</span>
              </button>
            )}
          </div>

          <div className="grid gap-3 border-t border-border pt-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-fg-muted">Needs review</span>
              <p className="mt-1 font-medium text-fg">
                {video.needs_medical_review ? "Yes" : "No"}
              </p>
              {canEdit && video.pillar !== "medications" && (
                <button
                  type="button"
                  onClick={() => void saveFields({ needs_medical_review: !video.needs_medical_review })}
                  className="mt-1 text-[11px] text-accent hover:underline"
                >
                  Toggle requirement
                </button>
              )}
            </div>
            <div>
              <span className="text-fg-muted">Reviewed at</span>
              <p className="mt-1 font-medium text-fg">{formatDateTime(video.reviewed_at)}</p>
            </div>
            <div>
              <span className="text-fg-muted">Reviewed by</span>
              <p className="mt-1 font-mono text-fg">{video.reviewed_by ?? "—"}</p>
            </div>
          </div>
        </div>
      )}

      {tab === "History" && (
        <div className="space-y-4">
          <AuditHistoryTab tableName="videos" rowId={video.id} />
          {isOwner && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-4">
              <p className="text-sm font-medium text-red-600 dark:text-red-400">
                Zona de peligro (solo propietario)
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Elimina este video y sus archivos de R2 (video, póster y subtítulos) de forma
                permanente.
              </p>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="mt-3 min-h-[40px] rounded-md border border-red-500/40 bg-red-500/10 px-3 text-xs font-medium text-red-600 hover:bg-red-500/20 dark:text-red-400"
              >
                Eliminar video y archivos R2
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title={`¿Eliminar "${video.title}"?`}
        description="Se eliminarán el registro en base de datos y los archivos de R2 (video, póster y subtítulos). Esta acción no se puede deshacer."
        confirmLabel="Eliminar permanentemente"
        destructive
        loading={busyAction}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDeleteVideo()}
      />

      <ConfirmDialog
        open={archiveOpen}
        title="Archive video?"
        description="This removes the video from the app without deleting its R2 media files."
        confirmLabel="Archive"
        destructive
        loading={busyAction}
        onCancel={() => setArchiveOpen(false)}
        onConfirm={() => void changeStatus("archived")}
      />

      <ConfirmDialog
        open={makePublicOpen}
        title="Make paid video public?"
        description="This makes a paid video public by copying it to the public galene-media bucket and removing it from private galene-members."
        confirmLabel="Make public"
        destructive
        loading={busyAction}
        onCancel={() => setMakePublicOpen(false)}
        onConfirm={() => void applyAccessChange("free")}
      />
    </div>
  );
}
