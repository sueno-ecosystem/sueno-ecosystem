import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import {
  fetchStoreCatalog,
  formatGaleneCardPrice,
  formatMinorPrice,
  isStoreEnabled,
  publicMediaUrl,
} from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { RingIntro } from "@/components/shared/RingIntro";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";
import type { PostTeaser } from "@/components/member/ComunidadFeedClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Inicio — Galene",
  robots: { index: false, follow: false },
};

const WAVE_HEIGHTS = [
  30, 55, 40, 70, 90, 60, 45, 80, 100, 65, 50, 75, 40, 60, 85, 55, 35, 70, 95,
  60, 45, 30, 55, 75, 40, 65, 50, 35, 60, 45,
];

function formatDuration(sec: number | null): string {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export default async function InicioPage() {
  await connection();
  const storeEnabled = isStoreEnabled();
  const [member, supabase] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
  ]);

  if (!member.userId) {
    redirect("/join?next=/inicio");
  }

  const [teasersRes, videosRes, catalogItems] = supabase
    ? await Promise.all([
        supabase.rpc("list_post_teasers", { p_limit: 12 }),
        supabase
          .from("videos")
          .select("id, slug, title, title_es, pillar, access, duration_seconds, poster_key")
          .eq("status", "published")
          .order("sort", { ascending: true })
          .limit(3),
        storeEnabled ? fetchStoreCatalog() : Promise.resolve([]),
      ])
    : [{ data: [] }, { data: [] }, []];

  const list = (teasersRes.data ?? []) as PostTeaser[];
  const videos = videosRes.data ?? [];
  const pinnedPost =
    list.find((p) => p.pinned_this_week && p.type !== "episode") ??
    list.find((p) => p.type !== "episode") ??
    null;
  const latestEpisode = list.find((p) => p.type === "episode") ?? null;

  // Build up to 4 unified ProductCards for "De la tienda"
  const storeCards: ProductCardItem[] = [];
  if (storeEnabled) {
    for (const item of catalogItems.slice(0, 4)) {
      if (item.kind === "galene") {
        const { label: priceLabel } = formatGaleneCardPrice(item.prices);
        const imgs = item.images
          .map((i) => publicMediaUrl(i.r2_key))
          .filter((u): u is string => Boolean(u));
        storeCards.push({
          id: item.product.id,
          name: item.product.name,
          subline: item.product.type === "physical" ? "Hecho en Colombia" : "Acceso Galene",
          priceLabel,
          badge: "atelier",
          href: `/tienda/${item.product.slug}`,
          ctaLabel: "Comprar",
          images: imgs,
          swatches: item.colorSwatches,
          tone: "t1",
          secondaryTone: "t3",
        });
      } else if (item.kind === "bundle") {
        const img = publicMediaUrl(item.bundle.hero_image_key);
        const price =
          item.bundle.price_cents !== null
            ? formatMinorPrice(item.bundle.price_cents, "usd")
            : "Ver paquete";
        storeCards.push({
          id: `bundle-${item.bundle.id}`,
          name: item.bundle.title_es || item.bundle.title,
          subline: `Paquete · ${item.items.length} ${item.items.length === 1 ? "pieza" : "piezas"}`,
          priceLabel: price,
          badge: "paquete",
          href: `/tienda/${item.bundle.slug}`,
          ctaLabel: "Ver paquete",
          images: img ? [img] : [],
          tone: "t2",
          secondaryTone: "t1",
        });
      } else {
        const img = publicMediaUrl(item.product.image_key);
        const price =
          item.product.price_cents !== null
            ? formatMinorPrice(item.product.price_cents, item.product.currency)
            : "[$__]";
        storeCards.push({
          id: item.product.id,
          name: item.product.name,
          subline: `En ${item.partnerName}`,
          priceLabel: price,
          badge: "seleccion",
          href: `/tienda/${item.product.slug}`,
          ctaLabel: `Ver en ${item.partnerName} ↗`,
          images: img ? [img] : [],
          tone: "t3",
          secondaryTone: "t2",
        });
      }
    }
  }

  return (
    <MemberShell
      active="inicio"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={storeEnabled}
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-11">
        <p className="ma-cap m-0 text-[#5A6B7E]">Tu espacio en Galene</p>
        <h1 className="ma-serif mt-2 text-[clamp(42px,4.8vw,64px)] leading-[1.04]">
          Buenas noches, {member.firstName || "[Nombre]"}.
        </h1>

        <section className="ma-night mt-7 grid items-center gap-6 overflow-hidden rounded-[28px] px-7 py-7 sm:grid-cols-[1fr_280px] sm:px-9">
          <div>
            {member.membershipEnabled ? (
              <>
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
                    <Link href="/join" className="ma-btn-night">
                      Conocer la membresía
                    </Link>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="ma-cap m-0 text-[#C9CFD6]">Bienvenida a Galene</p>
                <p className="ma-serif mt-2 text-[30px] leading-[1.15]">
                  Un espacio tranquilo para entender tus noches.
                </p>
                <p className="mt-2 text-[15px] text-[#C9CFD6]">
                  Todos los videos, escritos y episodios están abiertos para ti. Crea una cuenta
                  gratuita para comentar y guardar tus favoritos.
                </p>
                {!member.userId && (
                  <div className="mt-5">
                    <Link href="/join" className="ma-btn-night">
                      Crea tu cuenta gratis
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="hidden sm:block">
            <RingIntro maxWidth={260} />
          </div>
        </section>

        <h2 className="ma-serif mt-16 text-[34px]">Esta semana</h2>
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {pinnedPost ? (
            <Link
              href={`/comunidad/${pinnedPost.slug}`}
              className="ma-card block overflow-hidden p-0 no-underline transition hover:border-[#B8893E]"
            >
              <div className="ma-thumb ma-thumb-art h-[280px] rounded-none">
                {pinnedPost.cover_key ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicMediaUrl(pinnedPost.cover_key) ?? ""}
                    alt={pinnedPost.title_es || pinnedPost.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="ma-thumb-moon" aria-hidden="true" />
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
                  {member.membershipEnabled && pinnedPost.access === "members" && (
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
                <p className="ma-meta mt-4">♡ {pinnedPost.likes_count ?? 0}</p>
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
                <div className="flex items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-[#B8893E]">
                    <svg width="14" height="16" viewBox="0 0 16 18" aria-hidden="true">
                      <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                    </svg>
                  </span>
                  <div className="flex h-9 flex-1 items-center gap-[3px]" aria-hidden="true">
                    {WAVE_HEIGHTS.map((h, i) => (
                      <i
                        key={i}
                        className="flex-1 rounded-[2px]"
                        style={{
                          height: `${h}%`,
                          background: i < 12 ? "#B8893E" : "rgba(246,241,233,0.35)",
                        }}
                      />
                    ))}
                  </div>
                </div>
                {latestEpisode.duration_seconds ? (
                  <p className="ma-meta mt-2 text-[#C9CFD6]">
                    {formatDuration(latestEpisode.duration_seconds)}
                  </p>
                ) : null}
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
          {videos.length === 0 ? (
            <div className="ma-card text-center text-sm text-[#5A6B7E] sm:col-span-3">
              Próximamente videos cortos para tu rutina nocturna.
            </div>
          ) : (
            videos.map((v, idx) => {
              const poster = publicMediaUrl(v.poster_key);
              const title = v.title_es || v.title;
              return (
                <Link key={v.id} href="/aprende" className="group block no-underline">
                  <div
                    className={`ma-thumb ma-thumb-art h-[200px] ${
                      idx === 1 ? "t2" : ""
                    }`}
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
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 top-[44%] grid h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[1.5px] border-[#F6F1E9]/80 bg-[#161A31]/25 backdrop-blur-[2px]"
                    >
                      <svg width="16" height="18" viewBox="0 0 16 18">
                        <path d="M2 1.5v15L15 9z" fill="#F6F1E9" />
                      </svg>
                    </span>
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

        <div className="mt-16 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="ma-card">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="ma-serif m-0 text-[30px]">En la comunidad</h2>
              <Link href="/comunidad" className="ma-meta no-underline hover:underline">
                Ir a Comunidad
              </Link>
            </div>
            <p className="mt-3 text-[15px] text-[#5A6B7E]">
              Escritos semanales, episodios del podcast y conversación privada entre miembros.
            </p>
            <div className="mt-5">
              <Link href="/comunidad" className="ma-btn-day">
                Ver publicaciones recientes
              </Link>
            </div>
          </section>

          <section className="ma-card-night flex flex-col justify-between">
            <div>
              <p className="ma-cap m-0 text-[#C9CFD6]">Solo en la app</p>
              <h2 className="ma-serif mt-2.5 text-[30px] leading-[1.12]">
                El Diario de las 4am
              </h2>
              <p className="mt-2 text-sm text-[#C9CFD6]">
                Escribe lo que te despierta. Se queda en tu teléfono, cifrado, y nadie más lo lee.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <span className="inline-flex h-11 items-center rounded-[10px] border border-dashed border-[#C9CFD6]/70 px-4 text-xs text-[#C9CFD6]">
                App Store · Próximamente
              </span>
              <span className="inline-flex h-11 items-center rounded-[10px] border border-dashed border-[#C9CFD6]/70 px-4 text-xs text-[#C9CFD6]">
                Google Play · Próximamente
              </span>
            </div>
          </section>
        </div>

        {storeEnabled && storeCards.length > 0 && (
          <section className="mt-16">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="ma-serif m-0 text-[34px]">De la tienda</h2>
              <Link href="/tienda" className="ma-meta no-underline hover:underline">
                Ver la tienda
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
              {storeCards.slice(0, 4).map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}
      </main>
    </MemberShell>
  );
}
