"use client";

import { useEffect, useMemo, useState } from "react";
import { VideoPlayer } from "@/components/VideoPlayer";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import type { Locale } from "@/lib/i18n";

export interface VideoItem {
  id: string;
  slug: string;
  title: string;
  title_es: string | null;
  summary: string | null;
  summary_es: string | null;
  pillar: string;
  access: string;
  duration_seconds: number | null;
  poster_key: string | null;
  captions_key: string | null;
  captions_es_key: string | null;
}

interface PillarItem {
  slug: string;
  title: string;
  title_es: string | null;
}

export interface SeriesItem {
  id: string;
  slug: string;
  title: string;
  title_es: string | null;
  description: string | null;
  description_es: string | null;
  cover_key: string | null;
  pillar: string;
  position: number;
}

export interface SeriesVideoLink {
  series_id: string;
  video_id: string;
  position: number;
}

const LAST_VIDEO_KEY = "galene_last_video_id";

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function AprendeClient({
  videos,
  pillars,
  series = [],
  seriesItems = [],
  isMember,
  membershipEnabled = false,
  mediaBaseUrl,
  locale = "es",
}: {
  videos: VideoItem[];
  pillars: PillarItem[];
  series?: SeriesItem[];
  seriesItems?: SeriesVideoLink[];
  isMember: boolean;
  membershipEnabled?: boolean;
  mediaBaseUrl: string;
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const [pillarFilter, setPillarFilter] = useState<string>("all");
  const [accessFilter, setAccessFilter] = useState<"all" | "free" | "members">("all");
  const [sortBy, setSortBy] = useState<"topic" | "shortest" | "longest">("topic");
  const [selectedId, setSelectedId] = useState<string | null>(videos[0]?.id ?? null);
  const [resumedFromStorage, setResumedFromStorage] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LAST_VIDEO_KEY);
      if (saved && videos.some((v) => v.id === saved)) {
        queueMicrotask(() => {
          setSelectedId(saved);
          setResumedFromStorage(true);
        });
      }
    } catch {
      // ignore storage errors
    }
  }, [videos]);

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

  const mediaUrl = (key: string | null) =>
    key ? `${mediaBaseUrl.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}` : null;

  const featured = useMemo(
    () => videos.find((v) => v.id === selectedId) ?? videos[0] ?? null,
    [videos, selectedId]
  );

  const lessonMetaByVideoId = useMemo(() => {
    const publishedVideoIds = new Set(videos.map((v) => v.id));
    const seriesById = new Map(series.map((s) => [s.id, s]));
    const grouped = new Map<string, SeriesVideoLink[]>();
    for (const item of seriesItems) {
      if (!seriesById.has(item.series_id) || !publishedVideoIds.has(item.video_id)) continue;
      const arr = grouped.get(item.series_id) ?? [];
      arr.push(item);
      grouped.set(item.series_id, arr);
    }
    const map = new Map<string, { index: number; total: number; seriesTitle: string }>();
    for (const [sid, list] of grouped.entries()) {
      const sorted = [...list].sort((a, b) => a.position - b.position);
      const s = seriesById.get(sid)!;
      const seriesTitle = isEn
        ? s.title || s.title_es || s.title
        : s.title_es || s.title;
      sorted.forEach((it, idx) => {
        map.set(it.video_id, { index: idx + 1, total: sorted.length, seriesTitle });
      });
    }
    return map;
  }, [videos, series, seriesItems, isEn]);

  const featuredLessonMeta = useMemo(() => {
    if (!featured) return null;
    const fromSeries = lessonMetaByVideoId.get(featured.id);
    if (fromSeries) {
      return {
        index: fromSeries.index,
        total: fromSeries.total,
        pillarLabel: fromSeries.seriesTitle,
      };
    }
    const samePillar = videos.filter((v) => v.pillar === featured.pillar);
    const pos = samePillar.findIndex((v) => v.id === featured.id);
    return {
      index: pos >= 0 ? pos + 1 : 1,
      total: samePillar.length,
      pillarLabel: pillarMap.get(featured.pillar) ?? featured.pillar,
    };
  }, [featured, videos, pillarMap, lessonMetaByVideoId]);

  const filtered = useMemo(() => {
    const base = videos.filter((v) => {
      if (pillarFilter !== "all" && v.pillar !== pillarFilter) return false;
      if (accessFilter !== "all" && v.access !== accessFilter) return false;
      return true;
    });
    if (sortBy === "shortest") {
      return [...base].sort(
        (a, b) => (a.duration_seconds ?? 9999) - (b.duration_seconds ?? 9999)
      );
    }
    if (sortBy === "longest") {
      return [...base].sort(
        (a, b) => (b.duration_seconds ?? 0) - (a.duration_seconds ?? 0)
      );
    }
    return base;
  }, [videos, pillarFilter, accessFilter, sortBy]);

  const grouped = useMemo(() => {
    const map = new Map<string, VideoItem[]>();
    for (const v of filtered) {
      const arr = map.get(v.pillar) ?? [];
      arr.push(v);
      map.set(v.pillar, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  function selectVideo(id: string) {
    setSelectedId(id);
    setResumedFromStorage(false);
    try {
      localStorage.setItem(LAST_VIDEO_KEY, id);
    } catch {
      // ignore storage errors
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div>
      <h1 className="ma-serif m-0 text-[clamp(44px,5vw,68px)] leading-[1.02]">
        {isEn ? "Learn" : "Aprende"}
      </h1>
      <p className="mt-3 max-w-[600px] text-[#5A6B7E]">
        {isEn
          ? "The library. Short lessons, organized by topic, to understand your nights step by step."
          : "La biblioteca. Lecciones cortas, ordenadas por tema, para entender tu noche paso a paso."}
      </p>

      {featured ? (
        <div className="mt-8 grid items-center gap-7 lg:grid-cols-[1.6fr_1fr]">
          <VideoPlayer
            videoId={featured.id}
            title={
              isEn
                ? featured.title || featured.title_es || featured.title
                : featured.title_es || featured.title
            }
            posterUrl={mediaUrl(featured.poster_key)}
            captionsEnUrl={mediaUrl(featured.captions_key)}
            captionsEsUrl={mediaUrl(featured.captions_es_key)}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {featuredLessonMeta && (
                <span className="ma-badge ma-b-sel">
                  {featuredLessonMeta.pillarLabel} ·{" "}
                  {isEn
                    ? `lesson ${featuredLessonMeta.index} of ${featuredLessonMeta.total}`
                    : `lección ${featuredLessonMeta.index} de ${featuredLessonMeta.total}`}
                </span>
              )}
              {membershipEnabled && featured.access === "members" && (
                <span className="ma-badge ma-b-mem">
                  {isEn ? "Members only" : "Solo miembros"}
                </span>
              )}
            </div>
            <h2 className="ma-serif mt-3 text-[34px] leading-[1.12]">
              {isEn
                ? featured.title || featured.title_es
                : featured.title_es || featured.title}
            </h2>
            {(featured.summary_es || featured.summary) && (
              <p className="mt-2.5 text-[15px] text-[#5A6B7E]">
                {isEn
                  ? featured.summary || featured.summary_es
                  : featured.summary_es || featured.summary}
              </p>
            )}
            <p className="ma-meta mt-4">
              {resumedFromStorage
                ? isEn
                  ? "Continue watching · "
                  : "Continuar viendo · "
                : ""}
              {formatDuration(featured.duration_seconds)}
              {featured.captions_es_key || featured.captions_key
                ? isEn
                  ? " · Subtitles ES · EN"
                  : " · Subtítulos ES · EN"
                : ""}
            </p>
          </div>
        </div>
      ) : (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          {isEn
            ? "No published videos yet. Check back soon."
            : "Aún no hay videos publicados. Vuelve pronto."}
        </div>
      )}

      {/* FilterDropdown row */}
      <div className="dd-row mt-14">
        <FilterDropdown
          title={isEn ? "Topic" : "Tema"}
          value={pillarFilter}
          defaultValue="all"
          onChange={setPillarFilter}
          options={[
            { value: "all", label: isEn ? "All topics" : "Todos los temas" },
            ...pillars.map((pl) => ({
              value: pl.slug,
              label: isEn ? pl.title || pl.title_es || pl.title : pl.title_es || pl.title,
            })),
          ]}
        />
        {membershipEnabled && (
          <FilterDropdown
            title={isEn ? "Access" : "Acceso"}
            value={accessFilter}
            defaultValue="all"
            onChange={(v) => setAccessFilter(v as "all" | "free" | "members")}
            options={[
              { value: "all", label: isEn ? "All" : "Todo" },
              { value: "free", label: isEn ? "Free" : "Gratis" },
              { value: "members", label: isEn ? "Members only" : "Solo miembros" },
            ]}
          />
        )}
        <span className="dd-desktop-only flex-1" />
        <FilterDropdown
          title={isEn ? "Sort" : "Ordenar"}
          value={sortBy}
          defaultValue="topic"
          align="right"
          onChange={(v) => setSortBy(v as "topic" | "shortest" | "longest")}
          options={[
            { value: "topic", label: isEn ? "By topic" : "Por tema" },
            { value: "shortest", label: isEn ? "Shortest" : "Más cortos" },
            { value: "longest", label: isEn ? "Longest" : "Más largos" },
          ]}
        />
      </div>

      {grouped.length === 0 ? (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          {isEn
            ? "No videos match these filters."
            : "No hay videos que coincidan con los filtros."}
        </div>
      ) : (
        grouped.map(([pillarSlug, list]) => (
          <section key={pillarSlug} className="mt-10">
            <h2 className="ma-serif m-0 text-[30px]">
              {pillarMap.get(pillarSlug) ?? pillarSlug}{" "}
              <span className="ma-meta font-sans text-sm font-normal">
                · {list.length}{" "}
                {isEn
                  ? list.length === 1
                    ? "lesson"
                    : "lessons"
                  : list.length === 1
                    ? "lección"
                    : "lecciones"}
              </span>
            </h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((v, idx) => {
                const locked = v.access === "members" && !isMember;
                const poster = mediaUrl(v.poster_key);
                const title = isEn ? v.title || v.title_es || v.title : v.title_es || v.title;
                const isSelected = featured?.id === v.id;

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => selectVideo(v.id)}
                    className={`group text-left transition ${
                      isSelected ? "opacity-100" : "opacity-95 hover:opacity-100"
                    }`}
                  >
                    <div
                      className={`ma-thumb ma-thumb-art h-[170px] ${
                        idx % 3 === 1 ? "t2" : idx % 3 === 2 ? "t3" : ""
                      } ${isSelected ? "ring-2 ring-[#B8893E]" : ""}`}
                    >
                      {poster ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={poster}
                          alt={title}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                      ) : (
                        <span className="ma-thumb-moon" aria-hidden="true" />
                      )}
                      {locked ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#161A31]/60 text-xs text-[#F6F1E9] backdrop-blur-sm">
                          <span>{isEn ? "Members only" : "Solo miembros"}</span>
                        </div>
                      ) : (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-[44%] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[1.5px] border-[#F6F1E9]/80 bg-[#161A31]/25"
                        >
                          <svg width="14" height="16" viewBox="0 0 16 18">
                            <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                          </svg>
                        </span>
                      )}
                      {v.duration_seconds && (
                        <span className="absolute bottom-3 right-3 rounded-full bg-[#161A31]/75 px-2.5 py-0.5 text-xs text-[#F6F1E9]">
                          {formatDuration(v.duration_seconds)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-[15px] font-medium text-[#1F2340]">{title}</p>
                    <p className="ma-meta mt-0.5">
                      {isEn
                        ? `Lesson ${idx + 1} of ${list.length}`
                        : `Lección ${idx + 1} de ${list.length}`}{" "}
                      ·{" "}
                      {v.access === "free"
                        ? isEn
                          ? "Free"
                          : "Gratis"
                        : isEn
                          ? "Members"
                          : "Miembros"}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
