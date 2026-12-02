import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { isStoreEnabled, publicMediaUrl } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import type { PostTeaser } from "@/components/member/ComunidadFeedClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Inicio — Galene",
  robots: { index: false, follow: false },
};

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export default async function InicioPage() {
  await connection();
  const [member, supabase] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
  ]);

  const [{ data: teasers }, { data: videos }] = supabase
    ? await Promise.all([
        supabase.rpc("list_post_teasers", { p_limit: 12 }),
        supabase
          .from("videos")
          .select("id, slug, title, title_es, pillar, access, duration_seconds, poster_key")
          .eq("status", "published")
          .order("sort", { ascending: true })
          .limit(3),
      ])
    : [{ data: [] }, { data: [] }];

  const list = (teasers ?? []) as PostTeaser[];
  const pinnedPost =
    list.find((p) => p.pinned_this_week && p.type !== "episode") ??
    list.find((p) => p.type !== "episode") ??
    null;
  const latestEpisode = list.find((p) => p.type === "episode") ?? null;

  return (
    <MemberShell
      active="inicio"
      firstName={member.firstName}
      storeEnabled={isStoreEnabled()}
    >
      <main className="ma-wrap pt-11">
        <p className="ma-cap m-0 text-[#5A6B7E]">Tu espacio en Galene</p>
        <h1 className="ma-serif mt-2 text-[clamp(42px,4.8vw,64px)] leading-[1.04]">
          Buenas noches, {member.firstName || "[Nombre]"}.
        </h1>

        <section className="ma-night mt-7 grid items-center gap-6 overflow-hidden rounded-[28px] px-7 py-7 sm:grid-cols-[1fr_260px] sm:px-9">
          <div>
            <p className="ma-cap m-0 text-[#C9CFD6]">
              {member.isMember ? "Tu membresía · Activa" : "Membresía Galene"}
            </p>
            <p className="ma-serif mt-2 text-[30px] leading-[1.15]">
              {member.isMember
                ? "Tu acceso está activo."
                : "Accede a todos los videos y a la comunidad."}
            </p>
            <p className="mt-2 text-[15px] text-[#C9CFD6]">
              {member.isMember
                ? "Tienes acceso a todos los videos, a comentar en la comunidad y al Diario de las 4am en la app."
                : "Algunas lecciones y escritos son gratis. Con la membresía desbloqueas todo el archivo."}
            </p>
            {!member.isMember && (
              <div className="mt-5">
                <Link href="/#founding" className="ma-btn-night">
                  Conocer la membresía
                </Link>
              </div>
            )}
          </div>
          <div className="hidden sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/galene-ring.webp"
              alt=""
              aria-hidden="true"
              className="mx-auto block w-[240px] max-w-full"
            />
          </div>
        </section>

        <h2 className="ma-serif mt-16 text-[34px]">Esta semana</h2>
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {pinnedPost ? (
            <Link
              href={`/comunidad/${pinnedPost.slug}`}
              className="ma-card block overflow-hidden p-0 no-underline transition hover:border-[#B8893E]"
            >
              <div className="ma-thumb ma-thumb-art h-[260px] rounded-none">
                {pinnedPost.cover_key && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicMediaUrl(pinnedPost.cover_key) ?? ""}
                    alt={pinnedPost.title_es || pinnedPost.title}
                    className="h-full w-full object-cover"
                  />
                )}
                <span className="absolute left-4 top-3.5 text-[10px] uppercase tracking-[0.22em] text-[#C9CFD6]">
                  Escrito por [Fundadora]
                </span>
              </div>
              <div className="p-6">
                <div className="flex flex-wrap gap-2">
                  {pinnedPost.pillar && (
                    <span className="ma-badge ma-b-sel">{pinnedPost.pillar}</span>
                  )}
                  {pinnedPost.access === "members" && (
                    <span className="ma-badge ma-b-mem">Solo miembros</span>
                  )}
                </div>
                <h3 className="ma-serif mt-3 text-[30px] leading-[1.12]">
                  {pinnedPost.title_es || pinnedPost.title}
                </h3>
                {(pinnedPost.excerpt_es || pinnedPost.excerpt) && (
                  <p className="mt-2.5 text-[15px] text-[#5A6B7E]">
                    {pinnedPost.excerpt_es || pinnedPost.excerpt}
                  </p>
                )}
              </div>
            </Link>
          ) : (
            <div className="ma-card flex items-center justify-center text-sm text-[#5A6B7E]">
              Próximamente el escrito de esta semana.
            </div>
          )}

          {latestEpisode ? (
            <Link
              href={`/comunidad/${latestEpisode.slug}`}
              className="ma-card-night flex flex-col justify-between no-underline"
            >
              <div>
                <p className="ma-cap m-0 text-[#C9CFD6]">Nuevo episodio · Podcast</p>
                <h3 className="ma-serif mt-3 text-[28px] leading-[1.15]">
                  Ep. {latestEpisode.episode_number ?? "[12]"} ·{" "}
                  {latestEpisode.title_es || latestEpisode.title}
                </h3>
                {(latestEpisode.excerpt_es || latestEpisode.excerpt) && (
                  <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
                    {latestEpisode.excerpt_es || latestEpisode.excerpt}
                  </p>
                )}
              </div>
              <div className="mt-6">
                <span className="ma-btn-night">Escuchar episodio</span>
              </div>
            </Link>
          ) : (
            <div className="ma-card-night flex flex-col justify-between">
              <div>
                <p className="ma-cap m-0 text-[#C9CFD6]">Podcast</p>
                <h3 className="ma-serif mt-3 text-[28px] leading-[1.15]">
                  Nuevos episodios cada semana
                </h3>
                <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
                  Conversaciones sin prisa sobre el sueño y la madrugada.
                </p>
              </div>
              <div className="mt-6">
                <Link href="/comunidad" className="ma-btn-night">
                  Ir a Comunidad
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="mt-16 flex items-baseline justify-between gap-4">
          <h2 className="ma-serif m-0 text-[34px]">Para ti esta noche</h2>
          <Link href="/aprende" className="ma-meta no-underline hover:underline">
            Ver todo en Aprende
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {(videos ?? []).length === 0 ? (
            <div className="ma-card sm:col-span-3 text-center text-sm text-[#5A6B7E]">
              Próximamente videos cortos para tu rutina nocturna.
            </div>
          ) : (
            (videos ?? []).map((v) => {
              const poster = publicMediaUrl(v.poster_key);
              const title = v.title_es || v.title;
              return (
                <Link key={v.id} href="/aprende" className="group block no-underline">
                  <div className="ma-thumb ma-thumb-art h-[200px]">
                    {poster && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={poster}
                        alt={title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                      />
                    )}
                    {v.duration_seconds && (
                      <span className="absolute bottom-3 right-3 rounded-full bg-[#161A31]/75 px-2.5 py-0.5 text-xs text-[#F6F1E9]">
                        {formatDuration(v.duration_seconds)}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 font-medium text-[#1F2340]">{title}</p>
                  <p className="ma-meta mt-0.5">
                    {v.access === "free" ? "Gratis" : "Miembros"}
                  </p>
                </Link>
              );
            })
          )}
        </div>

        <section className="ma-card-night mt-16 grid items-center gap-6 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="ma-cap m-0 text-[#C9CFD6]">Solo en la app</p>
            <h2 className="ma-serif mt-2.5 text-[30px] leading-[1.12]">El Diario de las 4am</h2>
            <p className="mt-2 max-w-xl text-sm text-[#C9CFD6]">
              Lo que escribes de madrugada se queda solo en tu teléfono. Nunca sube a la web ni a
              nuestros servidores.
            </p>
          </div>
          <Link href="/bienvenida" className="ma-btn-night">
            Ver cómo funciona
          </Link>
        </section>
      </main>
    </MemberShell>
  );
}
