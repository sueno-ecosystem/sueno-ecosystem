"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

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
}

interface PillarOption {
  slug: string;
  title: string;
  title_es: string | null;
}

function formatDateEs(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDur(sec: number | null): string | null {
  if (!sec || sec <= 0) return null;
  const m = Math.max(1, Math.round(sec / 60));
  return `${m} min`;
}

export function ComunidadFeedClient({
  teasers,
  pillars,
  mediaBaseUrl,
}: {
  teasers: PostTeaser[];
  pillars: PillarOption[];
  mediaBaseUrl: string;
}) {
  const [typeFilter, setTypeFilter] = useState<"all" | "article" | "episode" | "video">("all");
  const [pillarFilter, setPillarFilter] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState(12);

  const pillarMap = useMemo(
    () => new Map(pillars.map((p) => [p.slug, p.title_es || p.title])),
    [pillars]
  );

  const filtered = useMemo(() => {
    return teasers.filter((t) => {
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (pillarFilter !== "all" && t.pillar !== pillarFilter) return false;
      return true;
    });
  }, [teasers, typeFilter, pillarFilter]);

  const shown = filtered.slice(0, visibleCount);
  const latestEpisode = teasers.find((t) => t.type === "episode") ?? null;

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_320px]">
      <div>
        <h1 className="ma-serif m-0 text-[clamp(44px,5vw,68px)] leading-[1.02]">Comunidad</h1>
        <p className="mt-3 max-w-[560px] text-[#5A6B7E]">
          Lo que [Fundadora] escribe y graba cada semana. Lee, escucha y responde. Aquí nadie
          duerme sola.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Todo"],
              ["article", "Escritos"],
              ["episode", "Podcast"],
              ["video", "Videos"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`ma-pill ${typeFilter === id ? "on" : ""}`}
            >
              {label}
            </button>
          ))}

          {pillars.length > 0 && <span className="w-3" />}

          {pillars.map((pl) => (
            <button
              key={pl.slug}
              type="button"
              onClick={() => setPillarFilter(pillarFilter === pl.slug ? "all" : pl.slug)}
              className={`ma-pill ${pillarFilter === pl.slug ? "on" : ""}`}
            >
              {pl.title_es || pl.title}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {shown.length === 0 ? (
            <div className="ma-card mt-4 text-center text-sm text-[#5A6B7E]">
              Aún no hay publicaciones en esta categoría.
            </div>
          ) : (
            shown.map((t) => {
              const title = t.title_es || t.title;
              const excerpt = t.excerpt_es || t.excerpt;
              const coverUrl = t.cover_key
                ? `${mediaBaseUrl.replace(/\/+$/, "")}/${t.cover_key.replace(/^\/+/, "")}`
                : null;
              const dur = formatDur(t.duration_seconds);
              const typeLabel =
                t.type === "episode"
                  ? `Podcast${dur ? ` · ${dur}` : ""}`
                  : t.type === "video"
                    ? `Video${dur ? ` · ${dur}` : ""}`
                    : "Escrito";

              return (
                <article
                  key={t.id}
                  className="grid gap-6 border-t border-[#E6E0D6] py-7 sm:grid-cols-[240px_1fr]"
                >
                  <Link href={`/comunidad/${t.slug}`} className="block no-underline">
                    <div className="ma-thumb ma-thumb-art h-[175px]">
                      {coverUrl && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={coverUrl}
                          alt={title}
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute left-3.5 top-3 text-[10px] uppercase tracking-[0.22em] text-[#C9CFD6]">
                        {typeLabel}
                      </span>
                    </div>
                  </Link>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {t.pillar && (
                        <span className="ma-badge ma-b-sel">
                          {pillarMap.get(t.pillar) ?? t.pillar}
                        </span>
                      )}
                      {t.access === "members" && (
                        <span className="ma-badge ma-b-mem">Solo miembros</span>
                      )}
                    </div>

                    <h2 className="ma-serif mt-3 text-[28px] leading-[1.15]">
                      <Link
                        href={`/comunidad/${t.slug}`}
                        className="no-underline hover:text-[#B8893E]"
                      >
                        {t.type === "episode" && t.episode_number
                          ? `Ep. ${t.episode_number} · ${title}`
                          : title}
                      </Link>
                    </h2>

                    {excerpt && (
                      <p className="mt-2 text-[15px] text-[#5A6B7E]">{excerpt}</p>
                    )}

                    <p className="ma-meta mt-3">
                      {formatDateEs(t.published_at)}
                      {dur ? ` · ${dur}` : ""}
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {filtered.length > visibleCount && (
          <div className="mt-7 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 12)}
              className="ma-pill"
            >
              Cargar más
            </button>
          </div>
        )}
      </div>

      <aside className="flex flex-col gap-5">
        {latestEpisode && (
          <Link
            href={`/comunidad/${latestEpisode.slug}`}
            className="ma-card-night block no-underline"
          >
            <p className="ma-cap m-0 text-[#C9CFD6]">Último episodio</p>
            <p className="ma-serif mt-2.5 text-[22px] leading-[1.2] text-[#F6F1E9]">
              Ep. {latestEpisode.episode_number ?? "[12]"} ·{" "}
              {latestEpisode.title_es || latestEpisode.title}
            </p>
            {latestEpisode.duration_seconds && (
              <p className="ma-meta mt-3 text-[#C9CFD6]">
                {formatDur(latestEpisode.duration_seconds)}
              </p>
            )}
          </Link>
        )}

        <div className="ma-card">
          <h2 className="ma-serif m-0 text-[24px]">Cómo cuidamos este lugar</h2>
          <ul className="mt-3 grid gap-2 pl-5 text-sm text-[#5A6B7E] list-disc">
            <li>Habla desde tu experiencia, sin juzgar la de otras.</li>
            <li>Nada de consejos médicos ni dosis. Galene acompaña, no diagnostica.</li>
            <li>Si algo te preocupa, reporta el comentario y lo revisamos.</li>
          </ul>
          <p className="ma-meta mt-3.5">
            Si estás en peligro o en crisis, llama a tu línea local de emergencias.
          </p>
        </div>
      </aside>
    </div>
  );
}
