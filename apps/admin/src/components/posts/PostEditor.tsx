"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, Circle, ShieldCheck, Trash2 } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import {
  approvePostAction,
  deletePostAction,
  updatePostAction,
} from "@/app/actions/content";
import { formatDateTime, publicMediaUrl } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  RichTextBlocksEditor,
  parseBlocks,
  type RichTextBlock,
} from "@/components/posts/RichTextBlocksEditor";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type VideoOption = { id: string; title: string; slug: string };

const TABS = ["Content", "Spanish", "Media & Episode", "SEO", "Review", "History"] as const;
type Tab = (typeof TABS)[number];

function toDatetimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostEditor({
  initialPost,
  pillars,
  videos,
  role,
  membershipEnabled = false,
}: {
  initialPost: PostRow;
  pillars: PillarRow[];
  videos: VideoOption[];
  role: AdminRole;
  membershipEnabled?: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const canApprove = role === "owner" || role === "reviewer";
  const isOwner = role === "owner";

  const [post, setPost] = useState<PostRow>(initialPost);
  const [tab, setTab] = useState<Tab>("Content");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Fields
  const [type, setType] = useState<"article" | "episode" | "video">(
    initialPost.type as "article" | "episode" | "video"
  );
  const [title, setTitle] = useState(initialPost.title);
  const [slug, setSlug] = useState(initialPost.slug);
  const [excerpt, setExcerpt] = useState(initialPost.excerpt ?? "");
  const [body, setBody] = useState<RichTextBlock[]>(() => parseBlocks(initialPost.body));

  const [titleEs, setTitleEs] = useState(initialPost.title_es ?? "");
  const [excerptEs, setExcerptEs] = useState(initialPost.excerpt_es ?? "");
  const [bodyEs, setBodyEs] = useState<RichTextBlock[]>(() => parseBlocks(initialPost.body_es));

  const [pillar, setPillar] = useState(initialPost.pillar ?? "");
  const [access, setAccess] = useState<"free" | "members">(
    initialPost.access === "members" ? "members" : "free"
  );
  const [pinnedThisWeek, setPinnedThisWeek] = useState(initialPost.pinned_this_week);
  const [publishedAtLocal, setPublishedAtLocal] = useState(() =>
    toDatetimeLocal(initialPost.published_at)
  );

  const [videoId, setVideoId] = useState(initialPost.video_id ?? "");
  const [episodeNumber, setEpisodeNumber] = useState(
    initialPost.episode_number !== null ? String(initialPost.episode_number) : ""
  );
  const [durationSeconds, setDurationSeconds] = useState(
    initialPost.duration_seconds !== null ? String(initialPost.duration_seconds) : ""
  );
  const [mediaKey, setMediaKey] = useState(initialPost.media_key ?? "");
  const [youtubeUrl, setYoutubeUrl] = useState(initialPost.youtube_url ?? "");
  const [appleUrl, setAppleUrl] = useState(initialPost.apple_podcasts_url ?? "");
  const [spotifyUrl, setSpotifyUrl] = useState(initialPost.spotify_url ?? "");

  const [seoTitle, setSeoTitle] = useState(initialPost.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initialPost.seo_description ?? "");

  const medicalOk = !post.needs_medical_review || Boolean(post.reviewed_at);
  const coverUrl = publicMediaUrl(post.cover_key);

  async function savePatch(patch: Record<string, unknown>, successMsg = "Saved.") {
    if (!canEdit) return;
    setSaving(true);
    setToast(null);
    setErrorMsg(null);
    const res = await updatePostAction(post.id, patch);
    setSaving(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "Failed to save post.");
      return;
    }
    setPost(res.data);
    setPublishedAtLocal(toDatetimeLocal(res.data.published_at));
    setToast(successMsg);
    router.refresh();
  }

  async function saveAllDetails(e: React.FormEvent) {
    e.preventDefault();
    const cleanBody = body.map((b) =>
      b.type === "list" ? { ...b, items: b.items.map((x) => x.trim()).filter(Boolean) } : b
    );
    const cleanBodyEs = bodyEs.map((b) =>
      b.type === "list" ? { ...b, items: b.items.map((x) => x.trim()).filter(Boolean) } : b
    );

    const publishedIso = publishedAtLocal ? new Date(publishedAtLocal).toISOString() : null;

    await savePatch({
      type,
      title: title.trim(),
      slug: slug.trim(),
      excerpt: excerpt.trim() || null,
      body: cleanBody,
      title_es: titleEs.trim() || null,
      excerpt_es: excerptEs.trim() || null,
      body_es: cleanBodyEs.length > 0 ? cleanBodyEs : null,
      pillar: pillar || null,
      access,
      pinned_this_week: pinnedThisWeek,
      published_at: publishedIso,
      video_id: videoId || null,
      episode_number: episodeNumber.trim() ? parseInt(episodeNumber, 10) : null,
      duration_seconds: durationSeconds.trim() ? parseInt(durationSeconds, 10) : null,
      media_key: mediaKey.trim() || null,
      youtube_url: youtubeUrl.trim() || null,
      apple_podcasts_url: appleUrl.trim() || null,
      spotify_url: spotifyUrl.trim() || null,
      seo_title: seoTitle.trim() || null,
      seo_description: seoDescription.trim() || null,
    });
  }

  async function handlePublish() {
    if (!medicalOk) {
      setErrorMsg("Medical review approval is required before publishing.");
      return;
    }
    const iso = publishedAtLocal
      ? new Date(publishedAtLocal).toISOString()
      : new Date().toISOString();
    await savePatch({ status: "published", published_at: iso }, "Post published.");
  }

  async function handleSchedule() {
    if (!medicalOk) {
      setErrorMsg("Medical review approval is required before scheduling.");
      return;
    }
    if (!publishedAtLocal) {
      setErrorMsg("Choose a Publish date/time before scheduling.");
      return;
    }
    await savePatch(
      { status: "scheduled", published_at: new Date(publishedAtLocal).toISOString() },
      "Post scheduled."
    );
  }

  async function handleApprove() {
    if (!canApprove) return;
    setSaving(true);
    setToast(null);
    setErrorMsg(null);
    const res = await approvePostAction(post.id);
    setSaving(false);
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "Failed to approve post.");
      return;
    }
    setPost(res.data);
    setToast("Medical review approved.");
    router.refresh();
  }

  async function handleDelete() {
    if (!isOwner) return;
    setSaving(true);
    const res = await deletePostAction(post.id);
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      setDeleteOpen(false);
      return;
    }
    router.push("/posts");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <Link
            href="/posts"
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Posts</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold tracking-tight">{post.title}</h1>
            <StatusBadge status={post.status} />
            <span className="rounded border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[11px] capitalize text-fg-muted">
              {post.type}
            </span>
          </div>
          <p className="font-mono text-xs text-fg-muted">
            /{post.slug} · Updated {formatDateTime(post.updated_at)}
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {post.status !== "scheduled" && (
              <button
                type="button"
                disabled={saving || !medicalOk}
                onClick={() => void handleSchedule()}
                className="rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-xs font-medium text-fg hover:bg-bg-muted disabled:opacity-45"
              >
                Schedule
              </button>
            )}
            {post.status !== "published" && (
              <button
                type="button"
                disabled={saving || !medicalOk}
                onClick={() => void handlePublish()}
                title={medicalOk ? "Publish now" : "Requires medical review approval first"}
                className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-45"
              >
                Publish
              </button>
            )}
            {post.status !== "archived" && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePatch({ status: "archived" }, "Post archived.")}
                className="rounded-md border border-border px-3 py-1.5 text-xs text-fg-muted hover:text-fg"
              >
                Archive
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2.5 py-1.5 text-xs text-red-500 hover:bg-red-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Medical review banner — shown ONLY when topic is Medications */}
      {(pillar === "medications" || post.needs_medical_review) && (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-bg-subtle px-4 py-2.5 text-xs">
          <span className="font-medium text-fg-muted">Revisión médica:</span>
          <span className="inline-flex items-center gap-1.5">
            {medicalOk ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-amber-500" />
            )}
            {post.reviewed_at
              ? "Revisión médica aprobada"
              : "Requiere aprobación médica antes de publicar (tema Medicamentos)"}
          </span>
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

      <div className="admin-tabs-scroll gap-1 border-b border-border">
        {TABS.filter(
          (t) => t !== "Review" || pillar === "medications" || post.needs_medical_review
        ).map((t) => {
          const labels: Record<Tab, string> = {
            Content: "Contenido",
            Spanish: "Español",
            "Media & Episode": "Portada y episodio",
            SEO: "Opciones avanzadas (SEO)",
            Review: "Revisión médica",
            History: "Historial",
          };
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium sm:px-3 sm:py-2 sm:text-xs ${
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

      {(tab === "Content" || tab === "Spanish" || tab === "Media & Episode" || tab === "SEO") && (
        <form
          onSubmit={saveAllDetails}
          className="space-y-5 rounded-lg border border-border bg-bg-subtle p-6"
        >
          {tab === "Content" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Title</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={!canEdit}
                    required
                    maxLength={200}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Slug</label>
                  <input
                    value={slug}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    disabled={!canEdit}
                    required
                    maxLength={120}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Type</label>
                  <select
                    value={type}
                    onChange={(e) =>
                      setType(e.target.value as "article" | "episode" | "video")
                    }
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  >
                    <option value="article">Article</option>
                    <option value="episode">Episode</option>
                    <option value="video">Video</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Pillar</label>
                  <select
                    value={pillar}
                    onChange={(e) => setPillar(e.target.value)}
                    disabled={!canEdit}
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

                {membershipEnabled && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-fg">Access</label>
                    <select
                      value={access}
                      onChange={(e) => setAccess(e.target.value as "free" | "members")}
                      disabled={!canEdit}
                      className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                    >
                      <option value="free">Free</option>
                      <option value="members">Members only</option>
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Publish date</label>
                  <input
                    type="datetime-local"
                    value={publishedAtLocal}
                    onChange={(e) => setPublishedAtLocal(e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-2.5 text-xs text-fg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-fg">
                <input
                  type="checkbox"
                  checked={pinnedThisWeek}
                  onChange={(e) => setPinnedThisWeek(e.target.checked)}
                  disabled={!canEdit}
                />
                <span>Pin to &ldquo;Esta semana&rdquo; on /inicio</span>
              </label>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Excerpt</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  disabled={!canEdit}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">
                  Body (structured blocks — no raw HTML)
                </label>
                <RichTextBlocksEditor
                  blocks={body}
                  disabled={!canEdit}
                  onChange={setBody}
                />
              </div>
            </>
          )}

          {tab === "Spanish" && (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Title (ES)</label>
                <input
                  value={titleEs}
                  onChange={(e) => setTitleEs(e.target.value)}
                  disabled={!canEdit}
                  maxLength={200}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Excerpt (ES)</label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={excerptEs}
                  onChange={(e) => setExcerptEs(e.target.value)}
                  disabled={!canEdit}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-medium text-fg">Body (ES)</label>
                <RichTextBlocksEditor
                  blocks={bodyEs}
                  disabled={!canEdit}
                  onChange={setBodyEs}
                />
              </div>
            </>
          )}

          {tab === "Media & Episode" && (
            <>
              <MediaUploadField
                kind="post_cover"
                entityId={post.id}
                accept="image/jpeg,image/png,image/webp"
                label="Cover image (R2 public)"
                hint="JPG, PNG, or WebP · max 5 MB"
                currentKey={post.cover_key}
                disabled={!canEdit}
                onUploaded={async (res) => {
                  await savePatch({ cover_key: res.key }, "Cover image updated.");
                }}
              />

              {coverUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={coverUrl}
                  alt={post.title}
                  className="h-36 rounded-md border border-border object-cover"
                />
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">Linked video (optional)</label>
                <select
                  value={videoId}
                  onChange={(e) => setVideoId(e.target.value)}
                  disabled={!canEdit}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                >
                  <option value="">None</option>
                  {videos.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} ({v.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Episode #</label>
                  <input
                    type="number"
                    min={1}
                    value={episodeNumber}
                    onChange={(e) => setEpisodeNumber(e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Duration (seconds)</label>
                  <input
                    type="number"
                    min={1}
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(e.target.value)}
                    disabled={!canEdit}
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">R2 audio/video key</label>
                  <input
                    value={mediaKey}
                    onChange={(e) => setMediaKey(e.target.value)}
                    disabled={!canEdit}
                    placeholder="videos/.../main.mp4"
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 font-mono text-xs text-fg"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">YouTube URL</label>
                  <input
                    type="url"
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="https://youtube.com/..."
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Apple Podcasts URL</label>
                  <input
                    type="url"
                    value={appleUrl}
                    onChange={(e) => setAppleUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="https://podcasts.apple.com/..."
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-fg">Spotify URL</label>
                  <input
                    type="url"
                    value={spotifyUrl}
                    onChange={(e) => setSpotifyUrl(e.target.value)}
                    disabled={!canEdit}
                    placeholder="https://open.spotify.com/..."
                    className="h-10 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg"
                  />
                </div>
              </div>
            </>
          )}

          {tab === "SEO" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">SEO title</label>
                <input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  disabled={!canEdit}
                  maxLength={160}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-fg">SEO description</label>
                <input
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  disabled={!canEdit}
                  maxLength={320}
                  className="h-10 w-full rounded-md border border-border bg-bg px-3 text-sm text-fg"
                />
              </div>
            </div>
          )}

          {canEdit && (
            <div className="flex justify-end border-t border-border pt-4">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          )}
        </form>
      )}

      {tab === "Review" && (
        <div className="space-y-4 rounded-lg border border-border bg-bg-subtle p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-fg">Medical &amp; clinical review</p>
              <p className="text-xs text-fg-muted">
                Posts in the Medications pillar automatically require approval from an owner or
                reviewer before publishing or scheduling. Editing approved content clears approval.
              </p>
            </div>
            {canApprove && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleApprove()}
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
              <p className="mt-1 font-medium text-fg">{post.needs_medical_review ? "Yes" : "No"}</p>
            </div>
            <div>
              <span className="text-fg-muted">Reviewed at</span>
              <p className="mt-1 font-medium text-fg">{formatDateTime(post.reviewed_at)}</p>
            </div>
            <div>
              <span className="text-fg-muted">Reviewed by</span>
              <p className="mt-1 font-mono text-fg">{post.reviewed_by ?? "—"}</p>
            </div>
          </div>
        </div>
      )}

      {tab === "History" && <AuditHistoryTab tableName="posts" rowId={post.id} />}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete post permanently?"
        description="This permanently deletes the post and its comments. Editors should archive instead."
        confirmLabel="Delete"
        destructive
        loading={saving}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
