"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Eye, Plus, RotateCcw, Upload } from "lucide-react";
import type { Database, Json } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { createPostAction } from "@/app/actions/content";
import { formatDateTime, publicMediaUrl, slugify } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { MediaUploadField } from "@/components/MediaUploadField";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdvancedSection } from "@/components/AdvancedSection";
import { getPostSiteVisibility } from "@/components/posts/PostsTable";

type PodcastShowRow = Database["public"]["Tables"]["podcast_show"]["Row"];
type PostRow = Database["public"]["Tables"]["posts"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

interface PodcastShowValue {
  name?: string;
  author?: string;
  language?: "es" | "en" | "es-en";
  description_es?: string;
  description?: string;
  cover_key?: string | null;
  youtube_url?: string;
  apple_url?: string;
  spotify_url?: string;
  instagram_url?: string;
}

function asShowValue(raw: Json | null | undefined): PodcastShowValue {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as PodcastShowValue;
}

export function PodcastManager({
  initialShow,
  initialEpisodes = [],
  pillars = [],
  role,
  webBaseUrl,
  membershipEnabled = false,
  showEpisodes = false,
}: {
  initialShow: PodcastShowRow | null;
  initialEpisodes?: PostRow[];
  pillars?: PillarRow[];
  role: AdminRole;
  webBaseUrl: string;
  membershipEnabled?: boolean;
  showEpisodes?: boolean;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";

  const initialDraft = asShowValue(initialShow?.draft_value);
  const [name, setName] = useState(initialDraft.name ?? "[Nombre del podcast]");
  const [author, setAuthor] = useState(initialDraft.author ?? "");
  const [language, setLanguage] = useState<"es" | "en" | "es-en">(
    initialDraft.language ?? "es"
  );
  const [descriptionEs, setDescriptionEs] = useState(initialDraft.description_es ?? "");
  const [description, setDescription] = useState(initialDraft.description ?? "");
  const [showEnglish, setShowEnglish] = useState(Boolean(initialDraft.description));
  const [coverKey, setCoverKey] = useState<string | null>(initialDraft.cover_key ?? null);
  const [youtubeUrl, setYoutubeUrl] = useState(initialDraft.youtube_url ?? "");
  const [appleUrl, setAppleUrl] = useState(initialDraft.apple_url ?? "");
  const [spotifyUrl, setSpotifyUrl] = useState(initialDraft.spotify_url ?? "");
  const [instagramUrl, setInstagramUrl] = useState(initialDraft.instagram_url ?? "");

  const [hasUnpublished, setHasUnpublished] = useState(
    initialShow?.has_unpublished_changes ?? true
  );
  const [publishedAt, setPublishedAt] = useState<string | null>(
    initialShow?.published_at ?? null
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Quick "Nuevo episodio" modal
  const [newEpOpen, setNewEpOpen] = useState(false);
  const [epTitle, setEpTitle] = useState("");
  const [epPillar, setEpPillar] = useState(pillars[0]?.slug ?? "environment");
  const [epAccess, setEpAccess] = useState<"free" | "members">("free");
  const [creatingEp, setCreatingEp] = useState(false);

  function buildPayload(): PodcastShowValue {
    return {
      name: name.trim() || "[Nombre del podcast]",
      author: author.trim() || undefined,
      language,
      description_es: descriptionEs.trim() || undefined,
      description: description.trim() || undefined,
      cover_key: coverKey,
      youtube_url: youtubeUrl.trim() || undefined,
      apple_url: appleUrl.trim() || undefined,
      spotify_url: spotifyUrl.trim() || undefined,
      instagram_url: instagramUrl.trim() || undefined,
    };
  }

  async function saveDraft(): Promise<boolean> {
    if (!canEdit) return false;
    setBusy(true);
    setErrorMsg(null);
    setToast(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("podcast_show")
      .update({ draft_value: buildPayload() as unknown as NonNullable<Json> })
      .eq("id", 1)
      .select("has_unpublished_changes, published_at")
      .single();
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return false;
    }
    setHasUnpublished(data?.has_unpublished_changes ?? true);
    setToast("Borrador del podcast guardado.");
    router.refresh();
    return true;
  }

  async function publishShow() {
    if (!canEdit) return;
    const saved = await saveDraft();
    if (!saved) return;
    setBusy(true);
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("publish_podcast_show");
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setHasUnpublished(false);
    setPublishedAt(new Date().toISOString());
    setToast("Información del podcast publicada en el sitio.");
    router.refresh();
  }

  async function discardDraft() {
    if (!canEdit) return;
    setBusy(true);
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("discard_podcast_show_draft");
    if (error) {
      setErrorMsg(error.message);
      setBusy(false);
      return;
    }
    const { data: fresh } = await supabase
      .from("podcast_show")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    setBusy(false);
    const v = asShowValue(fresh?.draft_value);
    setName(v.name ?? "[Nombre del podcast]");
    setAuthor(v.author ?? "");
    setLanguage(v.language ?? "es");
    setDescriptionEs(v.description_es ?? "");
    setDescription(v.description ?? "");
    setCoverKey(v.cover_key ?? null);
    setYoutubeUrl(v.youtube_url ?? "");
    setAppleUrl(v.apple_url ?? "");
    setSpotifyUrl(v.spotify_url ?? "");
    setInstagramUrl(v.instagram_url ?? "");
    setHasUnpublished(fresh?.has_unpublished_changes ?? false);
    setToast("Borrador descartado.");
    router.refresh();
  }

  async function handleCreateEpisode(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !epTitle.trim()) return;
    setCreatingEp(true);
    setErrorMsg(null);
    const slug = slugify(epTitle) || `episodio-${Date.now()}`;
    const res = await createPostAction({
      type: "episode",
      title: epTitle.trim(),
      slug,
      pillar: epPillar || null,
      access: membershipEnabled ? epAccess : "free",
    });
    if (res.error || !res.data) {
      setErrorMsg(res.error ?? "No se pudo crear el episodio.");
      setCreatingEp(false);
      return;
    }
    setNewEpOpen(false);
    router.push(`/posts/${res.data.id}`);
    router.refresh();
  }

  const coverUrl = publicMediaUrl(coverKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight">Podcast</h1>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                publishedAt && !hasUnpublished
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}
            >
              {publishedAt && !hasUnpublished
                ? "Publicado"
                : publishedAt
                  ? "Cambios sin publicar"
                  : "Borrador"}
            </span>
          </div>
          <p className="text-sm text-fg-muted">
            Información del show (usada en /comunidad y páginas de episodio) y lista de episodios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border px-3 text-xs text-fg hover:bg-bg-subtle"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Vista previa</span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
          >
            Historial
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveDraft()}
                className="inline-flex min-h-[38px] items-center rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
              >
                Guardar borrador
              </button>
              {hasUnpublished && publishedAt && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void discardDraft()}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Descartar</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void publishShow()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Publicar</span>
              </button>
            </>
          )}
        </div>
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

      {/* Show config form */}
      <section className="space-y-4 rounded-lg border border-border bg-bg p-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Nombre del podcast</label>
            <input
              disabled={!canEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
            <p className="mt-1 text-[11px] text-fg-muted">
              Aparece en la cabecera de la comunidad y en las páginas de episodios.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Autor / Host</label>
            <input
              disabled={!canEdit}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Nombre de la creadora"
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-fg-muted">Descripción</label>
          <textarea
            disabled={!canEdit}
            rows={3}
            value={descriptionEs}
            onChange={(e) => setDescriptionEs(e.target.value)}
            placeholder="De qué trata el podcast y cuándo sale cada episodio."
            className="w-full rounded-md border border-border bg-bg px-3 py-2 text-base text-fg md:text-sm"
          />
        </div>

        <AdvancedSection
          title="Opciones avanzadas"
          description="Idioma y versión en inglés."
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Idioma principal</label>
              <select
                disabled={!canEdit}
                value={language}
                onChange={(e) => setLanguage(e.target.value as "es" | "en" | "es-en")}
                className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:max-w-xs md:text-sm"
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
                <option value="es-en">Bilingüe</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-fg">
              <input
                type="checkbox"
                checked={showEnglish}
                onChange={(e) => setShowEnglish(e.target.checked)}
              />
              <span>Agregar versión en inglés</span>
            </label>
            {showEnglish && (
              <div>
                <label className="mb-1 block text-xs text-fg-muted">Descripción en inglés</label>
                <textarea
                  disabled={!canEdit}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-base text-fg md:text-sm"
                />
              </div>
            )}
          </div>
        </AdvancedSection>

        {canEdit && (
          <MediaUploadField
            label="Portada del podcast"
            hint="JPG, PNG o WebP (máx. 5 MB)"
            kind="podcast_cover"
            entityId="show"
            currentKey={coverKey}
            accept="image/jpeg,image/png,image/webp"
            onUploaded={(res) => setCoverKey(res.key)}
          />
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-fg-muted">YouTube URL</label>
            <input
              disabled={!canEdit}
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtube.com/@..."
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Apple Podcasts URL</label>
            <input
              disabled={!canEdit}
              type="url"
              value={appleUrl}
              onChange={(e) => setAppleUrl(e.target.value)}
              placeholder="https://podcasts.apple.com/..."
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Spotify URL</label>
            <input
              disabled={!canEdit}
              type="url"
              value={spotifyUrl}
              onChange={(e) => setSpotifyUrl(e.target.value)}
              placeholder="https://open.spotify.com/show/..."
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Instagram URL</label>
            <input
              disabled={!canEdit}
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/..."
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
        </div>
      </section>

      {historyOpen && <AuditHistoryTab tableName="podcast_show" rowId="1" />}

      {/* Episodes list (only shown when explicitly enabled; episodes are managed in Publicaciones) */}
      {showEpisodes && (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-fg">
              Episodios ({initialEpisodes.length})
            </h2>
            <p className="text-xs text-fg-muted">
              Publicaciones con tipo episodio. Haz clic en cualquiera para editarlo.
            </p>
          </div>
          {canEdit && (
            <Link
              href="/posts/new?type=episode"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-fg hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nuevo episodio</span>
            </Link>
          )}
        </div>

        {newEpOpen && canEdit && (
          <form
            onSubmit={(e) => void handleCreateEpisode(e)}
            className="space-y-3 rounded-lg border border-border bg-bg p-4"
          >
            <p className="text-xs font-semibold text-fg">Nuevo episodio</p>
            <div className="grid gap-3 md:grid-cols-3">
              <input
                required
                value={epTitle}
                onChange={(e) => setEpTitle(e.target.value)}
                placeholder="Título del episodio"
                className="min-h-[44px] rounded-md border border-border bg-bg px-3 text-base text-fg md:col-span-2 md:text-sm"
              />
              <select
                value={epPillar}
                onChange={(e) => setEpPillar(e.target.value)}
                className="min-h-[44px] rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
              >
                {pillars.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title_es || p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {membershipEnabled && (
                <select
                  value={epAccess}
                  onChange={(e) => setEpAccess(e.target.value as "free" | "members")}
                  className="min-h-[40px] rounded-md border border-border bg-bg px-3 text-xs text-fg"
                >
                  <option value="free">Público (free)</option>
                  <option value="members">Solo miembros</option>
                </select>
              )}
              <button
                type="submit"
                disabled={creatingEp}
                className="min-h-[40px] rounded-md bg-accent px-4 text-xs font-medium text-accent-fg disabled:opacity-50"
              >
                {creatingEp ? "Creando…" : "Crear borrador"}
              </button>
              <button
                type="button"
                onClick={() => setNewEpOpen(false)}
                className="min-h-[40px] rounded-md border border-border px-3 text-xs text-fg-muted"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {initialEpisodes.length === 0 ? (
            <div className="rounded-lg border border-border bg-bg p-8 text-center text-xs text-fg-muted">
              Aún no hay episodios creados.
            </div>
          ) : (
            initialEpisodes.map((ep) => {
              const vis = getPostSiteVisibility(ep, membershipEnabled);
              const liveUrl = `${webBaseUrl.replace(/\/+$/, "")}/comunidad/${ep.slug}`;
              return (
                <div
                  key={ep.id}
                  onClick={() => router.push(`/posts/${ep.id}`)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg p-3.5 hover:bg-bg-subtle"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-fg">
                      {ep.episode_number ? `#${ep.episode_number} · ` : ""}
                      {ep.title_es || ep.title}
                    </p>
                    <p className="text-xs text-fg-muted">
                      /{ep.slug} · {formatDateTime(ep.published_at)} · Visible:{" "}
                      {vis.visible ? vis.reason : `No (${vis.reason})`}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <StatusBadge status={ep.status} />
                    {vis.visible && (
                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs text-fg-muted hover:text-fg"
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
      </section>
      )}

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-border bg-bg p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
                Vista previa del show (borrador)
              </p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-xs text-fg-muted hover:text-fg"
              >
                Cerrar
              </button>
            </div>
            <div className="mt-4 flex items-start gap-4">
              {coverUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={coverUrl}
                  alt={name}
                  className="h-20 w-20 shrink-0 rounded-lg border border-border object-cover"
                />
              ) : (
                <div className="h-20 w-20 shrink-0 rounded-lg border border-border bg-bg-muted" />
              )}
              <div>
                <p className="text-base font-semibold text-fg">{name}</p>
                {author && <p className="text-xs text-fg-muted">Con {author}</p>}
                {descriptionEs && (
                  <p className="mt-2 text-xs leading-relaxed text-fg-muted">
                    {descriptionEs}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-accent">
                  {youtubeUrl && <span>YouTube</span>}
                  {appleUrl && <span>Apple Podcasts</span>}
                  {spotifyUrl && <span>Spotify</span>}
                  {instagramUrl && <span>Instagram</span>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
