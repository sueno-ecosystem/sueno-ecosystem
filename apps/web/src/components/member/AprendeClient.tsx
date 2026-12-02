"use client";

import { useMemo, useState } from "react";
import { VideoPlayer } from "@/components/VideoPlayer";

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

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function AprendeClient({
  videos,
  pillars,
  isMember,
  mediaBaseUrl,
}: {
  videos: VideoItem[];
  pillars: PillarItem[];
  isMember: boolean;
  mediaBaseUrl: string;
}) {
  const [pillarFilter, setPillarFilter] = useState<string>("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(videos[0]?.id ?? null);

  const pillarMap = useMemo(
    () => new Map(pillars.map((p) => [p.slug, p.title_es || p.title])),
    [pillars]
  );

  const mediaUrl = (key: string | null) =>
    key ? `${mediaBaseUrl.replace(/\/+$/, "")}/${key.replace(/^\/+/, "")}` : null;

  const featured = useMemo(
    () => videos.find((v) => v.id === selectedId) ?? videos[0] ?? null,
    [videos, selectedId]
  );

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (pillarFilter !== "all" && v.pillar !== pillarFilter) return false;
      if (freeOnly && v.access !== "free") return false;
      return true;
    });
  }, [videos, pillarFilter, freeOnly]);

  const grouped = useMemo(() => {
    const map = new Map<string, VideoItem[]>();
    for (const v of filtered) {
      const arr = map.get(v.pillar) ?? [];
      arr.push(v);
      map.set(v.pillar, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div>
      <h1 className="ma-serif m-0 text-[clamp(44px,5vw,68px)] leading-[1.02]">Aprende</h1>
      <p className="mt-3 max-w-[560px] text-[#5A6B7E]">
        Videos cortos para entender tu noche. Algunos son gratis; el resto es para miembros.
      </p>

      {featured ? (
        <div className="mt-8 grid items-center gap-7 lg:grid-cols-[1.55fr_1fr]">
          <VideoPlayer
            videoId={featured.id}
            title={featured.title_es || featured.title}
            posterUrl={mediaUrl(featured.poster_key)}
            captionsEnUrl={mediaUrl(featured.captions_key)}
            captionsEsUrl={mediaUrl(featured.captions_es_key)}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="ma-badge ma-b-sel">
                {pillarMap.get(featured.pillar) ?? featured.pillar}
              </span>
              {featured.access === "members" && (
                <span className="ma-badge ma-b-mem">Solo miembros</span>
              )}
            </div>
            <h2 className="ma-serif mt-3 text-[34px] leading-[1.12]">
              {featured.title_es || featured.title}
            </h2>
            {(featured.summary_es || featured.summary) && (
              <p className="mt-2.5 text-[15px] text-[#5A6B7E]">
                {featured.summary_es || featured.summary}
              </p>
            )}
            <p className="ma-meta mt-4">
              {formatDuration(featured.duration_seconds)}
              {featured.captions_es_key || featured.captions_key
                ? " · Subtítulos disponibles"
                : ""}
            </p>
          </div>
        </div>
      ) : (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          Aún no hay videos publicados. Vuelve pronto.
        </div>
      )}

      <div className="mt-14 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPillarFilter("all")}
          className={`ma-pill ${pillarFilter === "all" ? "on" : ""}`}
        >
          Todo
        </button>
        {pillars.map((pl) => (
          <button
            key={pl.slug}
            type="button"
            onClick={() => setPillarFilter(pl.slug)}
            className={`ma-pill ${pillarFilter === pl.slug ? "on" : ""}`}
          >
            {pl.title_es || pl.title}
          </button>
        ))}
        <span className="w-3" />
        <button
          type="button"
          onClick={() => setFreeOnly(!freeOnly)}
          className={`ma-pill ${freeOnly ? "on" : ""}`}
        >
          Solo gratis
        </button>
      </div>

      {grouped.length === 0 ? (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          No hay videos que coincidan con los filtros.
        </div>
      ) : (
        grouped.map(([pillarSlug, list]) => (
          <section key={pillarSlug} className="mt-10">
            <h2 className="ma-serif m-0 text-[30px]">
              {pillarMap.get(pillarSlug) ?? pillarSlug}
            </h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {list.map((v) => {
                const locked = v.access === "members" && !isMember;
                const poster = mediaUrl(v.poster_key);
                const title = v.title_es || v.title;
                const isSelected = featured?.id === v.id;

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(v.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`group text-left transition ${
                      isSelected ? "opacity-100" : "opacity-95 hover:opacity-100"
                    }`}
                  >
                    <div
                      className={`ma-thumb ma-thumb-art h-[170px] ${
                        isSelected ? "ring-2 ring-[#B8893E]" : ""
                      }`}
                    >
                      {poster && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={poster}
                          alt={title}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        />
                      )}
                      {locked && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#161A31]/55 text-xs text-[#F6F1E9]">
                          <span>Solo miembros</span>
                        </div>
                      )}
                      {v.duration_seconds && (
                        <span className="absolute bottom-3 right-3 rounded-full bg-[#161A31]/75 px-2.5 py-0.5 text-xs text-[#F6F1E9]">
                          {formatDuration(v.duration_seconds)}
                        </span>
                      )}
                    </div>
                    <p className="mt-2.5 text-[15px] font-medium text-[#1F2340]">{title}</p>
                    <p className="ma-meta mt-0.5">
                      {v.access === "free" ? "Gratis" : "Miembros"}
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
