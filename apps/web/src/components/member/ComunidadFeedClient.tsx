"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import { LikeButton } from "@/components/shared/LikeButton";
import {
  ApplePodcastsIcon,
  InstagramIcon,
  YouTubeIcon,
} from "@/components/v3/PlatformIcons";
import { localizePath, type Locale } from "@/lib/i18n";

export interface PostTeaser {
  id: string;
  slug: string;
  type: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  cover_key: string | null;
  pillar: string | null;
  access: string;
  published_at: string | null;
  pinned_this_week: boolean;
  video_id: string | null;
  episode_number: number | null;
  duration_seconds: number | null;
  likes_count?: number;
}

interface PillarOption {
  slug: string;
  title: string;
  title_es: string | null;
}

const WAVE_BARS = [
  30, 55, 40, 70, 90, 60, 45, 80, 100, 65, 50, 75, 40, 60, 85, 55, 35, 70, 95,
  60, 45, 30, 55, 75, 40, 65, 50, 35, 60, 45, 70, 50,
];

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function formatDate(iso: string | null, locale: Locale): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(locale === "en" ? "en-US" : "es-ES", {
    day: "numeric",
    month: "short",
  });
}

export function ComunidadFeedClient({
  teasers,
  pillars,
  mediaBaseUrl,
  isMember,
  likedPostIds,
  locale = "es",
}: {
  teasers: PostTeaser[];
  pillars: PillarOption[];
  mediaBaseUrl: string;
  isMember: boolean;
  likedPostIds: string[];
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const [typeFilter, setTypeFilter] = useState("all");
  const [pillarFilter, setPillarFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"recent" | "popular">("recent");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => new Set());

  const likedSet = useMemo(() => new Set(likedPostIds), [likedPostIds]);
  const pillarMap = useMemo(
    () =>
      new Map(
        pillars.map((p) => [
          p.slug,
          isEn ? p.title || p.title_es || p.title : p.title_es || p.title,
        ])
      ),
    [pillars, isEn]
  );

  const episodeCount = useMemo(
    () => teasers.filter((t) => t.type === "episode").length,
    [teasers]
  );
  const latestEpisode = useMemo(
    () => teasers.find((t) => t.type === "episode") ?? null,
    [teasers]
  );

  const filtered = useMemo(() => {
    const base = teasers.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (pillarFilter !== "all" && t.pillar !== pillarFilter) return false;
      return true;
    });
    if (sortBy === "popular") {
      return [...base].sort((a, b) => (b.likes_count ?? 0) - (a.likes_count ?? 0));
    }
    return base;
  }, [teasers, typeFilter, pillarFilter, sortBy]);

  function handleShare(post: PostTeaser) {
    const url = `${window.location.origin}${localizePath(`/comunidad/${post.slug}`, locale)}`;
    void navigator.clipboard?.writeText(url);
    setCopiedId(post.id);
    setTimeout(() => setCopiedId((curr) => (curr === post.id ? null : curr)), 2000);
  }

  function toggleSave(postId: string) {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  }

  const baseMedia = mediaBaseUrl.replace(/\/+$/, "");

  return (
    <div>
      {/* Profile header */}
      <section className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <span className="ring-av h-24 w-24 p-[3px]">
          <span className="!border-[3px] !text-[40px]">G</span>
        </span>
        <div>
          <h1 className="ma-serif m-0 text-[clamp(40px,4.4vw,56px)] leading-[1.02]">
            {isEn ? "Community" : "Comunidad"}
          </h1>
          <p className="mt-1.5 text-[15px]">
            <strong className="font-medium">Galene</strong>{" "}
            <span className="ma-meta">
              {isEn
                ? "· essays, episodes, and quiet conversation"
                : "· escritos, episodios y conversación tranquila"}
            </span>
          </p>
          <div className="mt-3 flex flex-wrap gap-7 text-sm">
            <span>
              <strong className="mr-1.5 text-[17px] font-medium">{teasers.length}</strong>
              {isEn ? "posts" : "publicaciones"}
            </span>
            <span>
              <strong className="mr-1.5 text-[17px] font-medium">{episodeCount}</strong>
              {isEn ? "episodes" : "episodios"}
            </span>
          </div>
          <div className="mt-3.5 flex flex-wrap gap-2.5">
            <span className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E6E0D6] bg-white px-3.5 text-xs text-[#1F2340]">
              <YouTubeIcon size={16} />
              YouTube
            </span>
            <span className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E6E0D6] bg-white px-3.5 text-xs text-[#1F2340]">
              <ApplePodcastsIcon size={16} />
              Apple Podcasts
            </span>
            <span className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E6E0D6] bg-white px-3.5 text-xs text-[#1F2340]">
              <InstagramIcon size={16} />
              Instagram
            </span>
          </div>
        </div>
      </section>

      {/* FilterDropdown row */}
      <div className="dd-row mt-9 border-t border-[#E6E0D6] pt-6">
        <FilterDropdown
          title={isEn ? "Format" : "Formato"}
          value={typeFilter}
          defaultValue="all"
          onChange={setTypeFilter}
          options={[
            { value: "all", label: isEn ? "All" : "Todo" },
            { value: "article", label: isEn ? "Essays" : "Escritos" },
            { value: "video", label: isEn ? "Videos" : "Videos" },
            { value: "episode", label: "Podcast" },
          ]}
        />
        <FilterDropdown
          title={isEn ? "Topic" : "Tema"}
          value={pillarFilter}
          defaultValue="all"
          onChange={setPillarFilter}
          options={[
            { value: "all", label: isEn ? "All topics" : "Todos los temas" },
            ...pillars.map((p) => ({
              value: p.slug,
              label: isEn ? p.title || p.title_es || p.title : p.title_es || p.title,
            })),
          ]}
        />
        <span className="dd-desktop-only flex-1" />
        <FilterDropdown
          title={isEn ? "Sort" : "Ordenar"}
          value={sortBy}
          defaultValue="recent"
          align="right"
          onChange={(v) => setSortBy(v as "recent" | "popular")}
          options={[
            { value: "recent", label: isEn ? "Most recent" : "Más recientes" },
            { value: "popular", label: isEn ? "Most liked" : "Más gustados" },
          ]}
        />
      </div>

      {/* Main feed + sidebar */}
      <div className="mt-8 grid items-start gap-12 lg:grid-cols-[minmax(0,620px)_320px] lg:justify-between">
        <div className="grid gap-6">
          {filtered.length === 0 ? (
            <div className="ma-card text-center text-sm text-[#5A6B7E]">
              {isEn
                ? "No posts match this filter yet."
                : "Aún no hay publicaciones con este filtro."}
            </div>
          ) : (
            filtered.map((post) => {
              const title = isEn ? post.title || post.title_es || post.title : post.title_es || post.title;
              const excerpt = isEn ? post.excerpt || post.excerpt_es : post.excerpt_es || post.excerpt;
              const postHref = localizePath(`/comunidad/${post.slug}`, locale);
              const cover = post.cover_key
                ? `${baseMedia}/${post.cover_key.replace(/^\/+/, "")}`
                : null;
              const pillarLabel = post.pillar
                ? pillarMap.get(post.pillar) ?? post.pillar
                : null;
              const isLocked = post.access === "members" && !isMember;
              const isSaved = savedIds.has(post.id);

              return (
                <article key={post.id} className="fp">
                  {/* Post header */}
                  <div className="flex items-center gap-3 px-4 py-4">
                    <span className="ring-av">
                      <span>G</span>
                    </span>
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-medium leading-tight text-[#1F2340]">
                        Galene
                      </p>
                      <p className="m-0 text-xs text-[#5A6B7E]">
                        {formatDate(post.published_at, locale)}
                        {pillarLabel ? ` · ${pillarLabel}` : ""}
                        {post.type === "episode" && !post.video_id
                          ? isEn
                            ? " · Podcast · audio only"
                            : " · Podcast · solo audio"
                          : post.type === "episode"
                            ? " · Podcast"
                            : ""}
                        {post.access === "members" ? (
                          <span className="text-[#8a6a2f]">
                            {isEn ? " · Members only" : " · Solo miembros"}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  {/* Native format body */}
                  {post.type === "video" ? (
                    <>
                      <Link
                        href={`/comunidad/${post.slug}`}
                        className="relative block no-underline"
                      >
                        <div className="ma-thumb ma-thumb-art aspect-[4/5] rounded-none">
                          {cover ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={cover}
                              alt={title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="ma-thumb-moon" aria-hidden="true" />
                          )}
                          {isLocked ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#161A31]/65 p-6 text-center text-[#F6F1E9] backdrop-blur-md">
                              <span className="ma-cap text-[#e9cd92]">Solo miembros</span>
                              <span className="ma-serif text-2xl">{title}</span>
                            </div>
                          ) : (
                            <>
                              <span
                                aria-hidden="true"
                                className="absolute left-1/2 top-[44%] grid h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[1.5px] border-[#F6F1E9]/80 bg-[#161A31]/25 backdrop-blur-[2px]"
                              >
                                <svg width="16" height="18" viewBox="0 0 16 18">
                                  <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                                </svg>
                              </span>
                              <span
                                aria-hidden="true"
                                className="absolute bottom-3.5 right-3.5 grid h-8 w-8 place-items-center rounded-full bg-[#161A31]/60"
                              >
                                <svg width="14" height="14" viewBox="0 0 14 14">
                                  <path d="M1.5 5h2.5L7.5 2v10L4 9H1.5z" fill="#F6F1E9" />
                                  <path
                                    d="M10 4.5l3 5M13 4.5l-3 5"
                                    stroke="#F6F1E9"
                                    strokeWidth="1.3"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </span>
                              <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#F6F1E9]/20">
                                <span className="block h-[3px] w-1/3 bg-[#B8893E]" />
                              </div>
                            </>
                          )}
                        </div>
                      </Link>
                      <div className="px-4 py-3.5 text-sm">
                        <Link
                          href={`/comunidad/${post.slug}`}
                          className="no-underline hover:underline"
                        >
                          <strong className="font-medium">[Fundadora]</strong> {title}
                          {post.duration_seconds ? (
                            <span className="ma-meta">
                              {" "}
                              · {formatDuration(post.duration_seconds)}
                            </span>
                          ) : null}
                        </Link>
                      </div>
                    </>
                  ) : post.type === "episode" && post.video_id ? (
                    <>
                      <Link
                        href={`/comunidad/${post.slug}`}
                        className="relative block no-underline"
                      >
                        <div className="ma-thumb ma-thumb-art t2 aspect-video rounded-none">
                          {cover ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={cover}
                              alt={title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="ma-thumb-moon" aria-hidden="true" />
                          )}
                          <span className="absolute left-4 top-3.5 text-[10px] uppercase tracking-[0.22em] text-[#C9CFD6]">
                            Episodio {post.episode_number ?? "[12]"} · video
                          </span>
                          {isLocked ? (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#161A31]/65 p-5 text-center text-[#F6F1E9] backdrop-blur-md">
                              <span className="ma-cap text-[#e9cd92]">Solo miembros</span>
                            </div>
                          ) : (
                            <span
                              aria-hidden="true"
                              className="absolute left-1/2 top-[44%] grid h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[1.5px] border-[#F6F1E9]/80 bg-[#161A31]/25 backdrop-blur-[2px]"
                            >
                              <svg width="16" height="18" viewBox="0 0 16 18">
                                <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                              </svg>
                            </span>
                          )}
                          {post.duration_seconds ? (
                            <span className="absolute bottom-3 right-3 rounded-full bg-[#161A31]/75 px-2.5 py-0.5 text-xs text-[#F6F1E9]">
                              {formatDuration(post.duration_seconds)}
                            </span>
                          ) : null}
                        </div>
                      </Link>
                      <div className="px-4 py-4 text-sm">
                        <Link
                          href={`/comunidad/${post.slug}`}
                          className="ma-serif block text-[24px] leading-[1.15] no-underline hover:underline"
                        >
                          Ep. {post.episode_number ?? "[12]"} · {title}
                        </Link>
                        {excerpt && <p className="mt-1.5 text-[#5A6B7E]">{excerpt}</p>}
                      </div>
                    </>
                  ) : post.type === "episode" ? (
                    /* Audio-only podcast card with waveform */
                    <Link
                      href={`/comunidad/${post.slug}`}
                      className="grid gap-4 bg-[#1F2340] p-4 text-[#F6F1E9] no-underline sm:grid-cols-[120px_1fr] sm:items-center"
                    >
                      <div className="ma-thumb ma-thumb-art t3 h-[120px]">
                        {cover ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={cover}
                            alt={title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="ma-thumb-moon" aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <p className="ma-cap m-0 text-[#C9CFD6]">
                          Episodio {post.episode_number ?? "[11]"}
                          {post.duration_seconds
                            ? ` · ${Math.max(1, Math.round(post.duration_seconds / 60))} min`
                            : ""}
                        </p>
                        <p className="ma-serif mt-1.5 text-[26px] leading-[1.15]">{title}</p>
                        <div className="mt-2.5 flex items-center gap-3.5">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-[#B8893E]">
                            <svg width="14" height="16" viewBox="0 0 16 18" aria-hidden="true">
                              <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                            </svg>
                          </span>
                          <div className="flex h-9 flex-1 items-center gap-[3px]" aria-hidden="true">
                            {WAVE_BARS.map((h, i) => (
                              <i
                                key={i}
                                className="flex-1 rounded-[2px]"
                                style={{
                                  height: `${h}%`,
                                  background: i < 11 ? "#B8893E" : "rgba(246,241,233,0.35)",
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ) : (
                    /* Text / Article LinkedIn-style post */
                    <>
                      <Link
                        href={postHref}
                        className="block px-4 pb-4 no-underline"
                      >
                        <h2 className="ma-serif text-[26px] leading-[1.15] text-[#1F2340] hover:underline">
                          {title}
                        </h2>
                        {excerpt && (
                          <p className="mt-2 text-[15.5px] leading-[1.65] text-[#1F2340]">
                            {excerpt}{" "}
                            <span className="text-[#5A6B7E]">
                              {isEn ? "… read more" : "… ver más"}
                            </span>
                          </p>
                        )}
                      </Link>
                      {cover && (
                        <Link
                          href={`/comunidad/${post.slug}`}
                          className="relative block no-underline"
                        >
                          <div className="ma-thumb h-[260px] rounded-none">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={cover}
                              alt={title}
                              className="h-full w-full object-cover"
                            />
                            {isLocked && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#161A31]/65 p-5 text-center text-[#F6F1E9] backdrop-blur-md">
                                <span className="ma-cap text-[#e9cd92]">Solo miembros</span>
                              </div>
                            )}
                          </div>
                        </Link>
                      )}
                    </>
                  )}

                  {/* Actions row */}
                  <div className="flex items-center gap-5 border-t border-[#F0EAE0] px-4 py-3 text-[13px] text-[#1F2340]">
                    <LikeButton
                      postId={post.id}
                      initialCount={post.likes_count ?? 0}
                      initialLiked={likedSet.has(post.id)}
                      canLike={isMember}
                    />

                    <Link
                      href={`${postHref}#comentarios`}
                      className="inline-flex items-center gap-1.5 no-underline hover:text-[#B8893E]"
                      aria-label={isEn ? "Comments" : "Comentarios"}
                    >
                      <svg width="17" height="16" viewBox="0 0 18 17" aria-hidden="true">
                        <path
                          d="M2 2.5h14v9H8l-4 3.5v-3.5H2z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>{isEn ? "Comment" : "Comentar"}</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleShare(post)}
                      className="inline-flex items-center gap-1.5 hover:text-[#B8893E]"
                      aria-label={isEn ? "Copy link" : "Compartir enlace"}
                    >
                      <svg width="16" height="16" viewBox="0 0 17 17" aria-hidden="true">
                        <path
                          d="M15.5 1.5 7 10M15.5 1.5 10.5 15.5 7 10 1.5 6.5z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                      </svg>
                      {copiedId === post.id ? (
                        <span className="text-xs text-[#8a6a2f]">
                          {isEn ? "Copied" : "Copiado"}
                        </span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleSave(post.id)}
                      aria-pressed={isSaved}
                      aria-label={isSaved ? "Quitar de guardados" : "Guardar"}
                      className={`ml-auto ${isSaved ? "text-[#B8893E]" : "hover:text-[#B8893E]"}`}
                    >
                      <svg width="14" height="17" viewBox="0 0 14 17" aria-hidden="true">
                        <path
                          d="M1.5 1.5h11v14L7 11.5l-5.5 4z"
                          fill={isSaved ? "#B8893E" : "none"}
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Sticky sidebar */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
          {latestEpisode && (
            <Link
              href={localizePath(`/comunidad/${latestEpisode.slug}`, locale)}
              className="ma-card-night block no-underline"
            >
              <p className="ma-cap m-0 text-[#C9CFD6]">
                {isEn ? "Listening now" : "Escuchando ahora"}
              </p>
              <p className="ma-serif mt-2.5 text-[22px] leading-[1.2]">
                Ep. {latestEpisode.episode_number ?? "[12]"} ·{" "}
                {isEn
                  ? latestEpisode.title || latestEpisode.title_es
                  : latestEpisode.title_es || latestEpisode.title}
              </p>
              <div className="mt-3 flex h-6 items-center gap-[3px]" aria-hidden="true">
                {WAVE_BARS.slice(0, 24).map((h, i) => (
                  <i
                    key={i}
                    className="flex-1 rounded-[2px]"
                    style={{
                      height: `${h}%`,
                      background: i < 10 ? "#B8893E" : "rgba(246,241,233,0.35)",
                    }}
                  />
                ))}
              </div>
              {latestEpisode.duration_seconds ? (
                <p className="ma-meta mt-2 text-[#C9CFD6]">
                  {formatDuration(latestEpisode.duration_seconds)}
                </p>
              ) : null}
            </Link>
          )}

          <div className="ma-card">
            <h2 className="ma-serif m-0 text-[24px]">
              {isEn ? "How we care for this space" : "Cómo cuidamos este lugar"}
            </h2>
            <ul className="mt-3 grid gap-2 pl-4 text-sm text-[#5A6B7E]">
              <li>
                {isEn
                  ? "Speak from your own experience, without judging others."
                  : "Habla desde tu experiencia, sin juzgar la de otras."}
              </li>
              <li>
                {isEn
                  ? "No medical advice or dosages. Galene accompanies, never diagnoses."
                  : "Nada de consejos médicos ni dosis. Galene acompaña, no diagnostica."}
              </li>
              <li>
                {isEn
                  ? "If something concerns you, report the comment and we will review it."
                  : "Si algo te preocupa, reporta el comentario y lo revisamos."}
              </li>
            </ul>
            <p className="ma-meta mt-3.5">
              {isEn
                ? "If you are in danger or crisis, please call your local emergency line."
                : "Si estás en peligro o en crisis, llama a tu línea local de emergencias."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
