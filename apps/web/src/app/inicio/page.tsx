import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import {
  fetchStoreCatalog,
  formatGaleneCardPrice,
  formatMinorPrice,
  isStoreEnabled,
  publicMediaUrl,
} from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";
import type { PostTeaser } from "@/components/member/ComunidadFeedClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Inicio — Galene",
  description: "Tu espacio de descanso en Galene.",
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
  const [member, supabase, locale] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
    getRequestLocale(),
  ]);
  const isEn = locale === "en";

  if (!member.userId) {
    redirect(localizePath("/join?next=/inicio", locale));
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
          subline:
            item.product.type === "physical"
              ? isEn
                ? "Handmade in Colombia"
                : "Hecho en Colombia"
              : isEn
                ? "Galene Access"
                : "Acceso Galene",
          priceLabel,
          badge: "atelier",
          href: localizePath(`/tienda/${item.product.slug}`, locale),
          ctaLabel: isEn ? "Shop" : "Comprar",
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
            : isEn
              ? "View bundle"
              : "Ver paquete";
        storeCards.push({
          id: `bundle-${item.bundle.id}`,
          name: isEn
            ? item.bundle.title || item.bundle.title_es || item.bundle.title
            : item.bundle.title_es || item.bundle.title,
          subline: isEn
            ? `Bundle · ${item.items.length} ${item.items.length === 1 ? "piece" : "pieces"}`
            : `Paquete · ${item.items.length} ${item.items.length === 1 ? "pieza" : "piezas"}`,
          priceLabel: price,
          badge: "paquete",
          href: localizePath(`/tienda/${item.bundle.slug}`, locale),
          ctaLabel: isEn ? "View bundle" : "Ver paquete",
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
          subline: isEn ? `At ${item.partnerName}` : `En ${item.partnerName}`,
          priceLabel: price,
          badge: "seleccion",
          href: localizePath(`/tienda/${item.product.slug}`, locale),
          ctaLabel: isEn ? `View at ${item.partnerName} ↗` : `Ver en ${item.partnerName} ↗`,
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
      <main className="w-full overflow-x-hidden pb-6">
        {/* Centered Editorial Greeting */}
        <section className="mx-auto max-w-[760px] px-6 pt-10 text-center">
          <p className="ma-cap m-0 text-[#8A6528]">
            {isEn ? "Your space in Galene" : "Tu espacio en Galene"}
          </p>
          <h1 className="ma-serif mt-2 text-[clamp(42px,4.8vw,64px)] leading-[1.04] text-[#1F2340]">
            {isEn
              ? member.firstName
                ? `Good evening, ${member.firstName}.`
                : "Good evening."
              : member.firstName
                ? `Buenas noches, ${member.firstName}.`
                : "Buenas noches."}
          </h1>
          <p className="mx-auto mt-3 max-w-[460px] text-[15px] leading-relaxed text-[#5A6B7E]">
            {isEn
              ? "A quiet place to understand your nights without rush."
              : "Un lugar tranquilo para entender tus noches sin afán."}
          </p>
        </section>

        {/* Full-Width Horizontal Top-Down Galene Ring Band */}
        <div className="relative my-6 w-full overflow-hidden" aria-hidden="true">
          <Image
            src="/brand/galene-ring-top.webp"
            alt=""
            width={3840}
            height={640}
            unoptimized
            decoding="async"
            className="mx-auto block h-[58px] w-[108%] max-w-none object-cover sm:h-[78px] md:h-[96px]"
            style={{
              filter:
                "drop-shadow(0 -4px 14px rgba(233, 205, 146, 0.5)) drop-shadow(0 12px 20px rgba(31, 35, 64, 0.22))",
            }}
          />
        </div>

        <div className="ma-wrap pt-2">
          {/* Latest Published Podcast or Video Drop */}
          {latestEpisode ? (
            <Link
              href={localizePath(`/comunidad/${latestEpisode.slug}`, locale)}
              className="ma-night block rounded-[28px] px-7 py-7 text-[#F6F1E9] no-underline shadow-[0_22px_50px_rgba(31,35,64,0.22)] transition hover:brightness-105 sm:px-9"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="ma-cap m-0 text-[#E9CD92]">
                  {isEn ? "Latest drop · Podcast" : "Lo último · Podcast"}
                </p>
                {latestEpisode.episode_number ? (
                  <span className="text-xs tracking-[0.14em] text-[#C9CFD6]">
                    EP. {latestEpisode.episode_number}
                  </span>
                ) : null}
              </div>
              <h2 className="ma-serif mt-2.5 text-[clamp(28px,3.4vw,40px)] leading-[1.1] text-[#F6F1E9]">
                {isEn
                  ? latestEpisode.title || latestEpisode.title_es
                  : latestEpisode.title_es || latestEpisode.title}
              </h2>
              <div className="mt-5 flex items-center gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-[#E9CD92]/75 bg-[#B8893E]/20">
                  <svg width="14" height="16" viewBox="0 0 16 18" aria-hidden="true">
                    <path d="M2 1.5v15L15 9z" fill="#E9CD92" />
                  </svg>
                </span>
                <div className="flex h-8 flex-1 items-center justify-between gap-[2px]" aria-hidden="true">
                  {WAVE_HEIGHTS.map((h, i) => (
                    <i
                      key={i}
                      className="w-[2.5px] shrink-0 rounded-full"
                      style={{
                        height: `${Math.max(20, h)}%`,
                        background: i < 11 ? "#E9CD92" : "rgba(246,241,233,0.28)",
                      }}
                    />
                  ))}
                </div>
              </div>
            </Link>
          ) : videos[0] ? (
            <Link
              href={localizePath(`/aprende?video=${encodeURIComponent(videos[0].slug)}`, locale)}
              className="ma-night block rounded-[28px] px-7 py-7 text-[#F6F1E9] no-underline shadow-[0_22px_50px_rgba(31,35,64,0.22)] transition hover:brightness-105 sm:px-9"
            >
              <p className="ma-cap m-0 text-[#E9CD92]">
                {isEn ? "Latest drop · Video" : "Lo último · Video"}
              </p>
              <h2 className="ma-serif mt-2.5 text-[clamp(28px,3.4vw,40px)] leading-[1.1] text-[#F6F1E9]">
                {isEn ? videos[0].title || videos[0].title_es : videos[0].title_es || videos[0].title}
              </h2>
            </Link>
          ) : null}

        <h2 className="ma-serif mt-12 text-[34px]">
          {isEn ? "This week" : "Esta semana"}
        </h2>
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          {pinnedPost ? (
            <Link
              href={localizePath(`/comunidad/${pinnedPost.slug}`, locale)}
              className="ma-card block overflow-hidden p-0 no-underline transition hover:border-[#B8893E]"
            >
              <div className="ma-thumb ma-thumb-art h-[280px] rounded-none">
                {pinnedPost.cover_key ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicMediaUrl(pinnedPost.cover_key) ?? ""}
                    alt={isEn ? pinnedPost.title || pinnedPost.title_es || "" : pinnedPost.title_es || pinnedPost.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="ma-thumb-moon" aria-hidden="true" />
                )}
                <span className="absolute left-4 top-3.5 text-[10px] uppercase tracking-[0.22em] text-[#C9CFD6]">
                  {isEn ? "Written by Galene" : "Escrito por Galene"}
                </span>
              </div>
              <div className="p-6">
                <div className="flex flex-wrap gap-2">
                  {pinnedPost.pillar && (
                    <span className="ma-badge ma-b-sel">{pinnedPost.pillar}</span>
                  )}
                  {member.membershipEnabled && pinnedPost.access === "members" && (
                    <span className="ma-badge ma-b-mem">
                      {isEn ? "Members only" : "Solo miembros"}
                    </span>
                  )}
                </div>
                <h3 className="ma-serif mt-3 text-[30px] leading-[1.12]">
                  {isEn ? pinnedPost.title || pinnedPost.title_es : pinnedPost.title_es || pinnedPost.title}
                </h3>
                {(pinnedPost.excerpt_es || pinnedPost.excerpt) && (
                  <p className="mt-2.5 text-[15px] text-[#5A6B7E]">
                    {isEn ? pinnedPost.excerpt || pinnedPost.excerpt_es : pinnedPost.excerpt_es || pinnedPost.excerpt}
                  </p>
                )}
                <p className="ma-meta mt-4">♡ {pinnedPost.likes_count ?? 0}</p>
              </div>
            </Link>
          ) : (
            <div className="ma-card flex items-center justify-center text-sm text-[#5A6B7E]">
              {isEn
                ? "This week's essay is coming soon."
                : "Próximamente el escrito de esta semana."}
            </div>
          )}

          {latestEpisode ? (
            <Link
              href={localizePath(`/comunidad/${latestEpisode.slug}`, locale)}
              className="ma-card-night flex flex-col justify-between no-underline"
            >
              <div>
                <p className="ma-cap m-0 text-[#C9CFD6]">
                  {isEn ? "New episode · Podcast" : "Nuevo episodio · Podcast"}
                </p>
                <h3 className="ma-serif mt-3 text-[28px] leading-[1.15]">
                  Ep. {latestEpisode.episode_number ?? "[12]"} ·{" "}
                  {isEn
                    ? latestEpisode.title || latestEpisode.title_es
                    : latestEpisode.title_es || latestEpisode.title}
                </h3>
                {(latestEpisode.excerpt_es || latestEpisode.excerpt) && (
                  <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
                    {isEn
                      ? latestEpisode.excerpt || latestEpisode.excerpt_es
                      : latestEpisode.excerpt_es || latestEpisode.excerpt}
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
                  {isEn ? "New episodes every week" : "Nuevos episodios cada semana"}
                </h3>
                <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
                  {isEn
                    ? "Unhurried conversations about sleep and the quiet hours."
                    : "Conversaciones sin prisa sobre el sueño y la madrugada."}
                </p>
              </div>
              <div className="mt-6">
                <Link href={localizePath("/comunidad", locale)} className="ma-btn-night">
                  {isEn ? "Go to Community" : "Ir a Comunidad"}
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="mt-16 flex items-baseline justify-between gap-4">
          <h2 className="ma-serif m-0 text-[34px]">
            {isEn ? "For you tonight" : "Para ti esta noche"}
          </h2>
          <Link
            href={localizePath("/aprende", locale)}
            className="ma-meta no-underline hover:underline"
          >
            {isEn ? "See all in Learn" : "Ver todo en Aprende"}
          </Link>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          {videos.length === 0 ? (
            <div className="ma-card text-center text-sm text-[#5A6B7E] sm:col-span-3">
              {isEn
                ? "Short videos for your evening wind-down are coming soon."
                : "Próximamente videos cortos para tu rutina nocturna."}
            </div>
          ) : (
            videos.map((v, idx) => {
              const poster = publicMediaUrl(v.poster_key);
              const title = isEn ? v.title || v.title_es || v.title : v.title_es || v.title;
              return (
                <Link
                  key={v.id}
                  href={localizePath("/aprende", locale)}
                  className="group block no-underline"
                >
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
                    {v.access === "free"
                      ? isEn
                        ? "Free"
                        : "Gratis"
                      : isEn
                        ? "Members"
                        : "Miembros"}
                  </p>
                </Link>
              );
            })
          )}
        </div>

        <div className="mt-16 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="ma-card">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="ma-serif m-0 text-[30px]">
                {isEn ? "In the community" : "En la comunidad"}
              </h2>
              <Link
                href={localizePath("/comunidad", locale)}
                className="ma-meta no-underline hover:underline"
              >
                {isEn ? "Go to Community" : "Ir a Comunidad"}
              </Link>
            </div>
            <p className="mt-3 text-[15px] text-[#5A6B7E]">
              {isEn
                ? "Weekly essays, podcast episodes, and private conversation among members."
                : "Escritos semanales, episodios del podcast y conversación privada entre miembros."}
            </p>
            <div className="mt-5">
              <Link href={localizePath("/comunidad", locale)} className="ma-btn-day">
                {isEn ? "View recent posts" : "Ver publicaciones recientes"}
              </Link>
            </div>
          </section>

          <section className="ma-card-night flex flex-col justify-between">
            <div>
              <p className="ma-cap m-0 text-[#C9CFD6]">
                {isEn ? "App only" : "Solo en la app"}
              </p>
              <h2 className="ma-serif mt-2.5 text-[30px] leading-[1.12]">
                {isEn ? "The 4am Journal" : "El Diario de las 4am"}
              </h2>
              <p className="mt-2 text-sm text-[#C9CFD6]">
                {isEn
                  ? "Write down what wakes you up. It stays encrypted on your phone and no one else reads it."
                  : "Escribe lo que te despierta. Se queda en tu teléfono, cifrado, y nadie más lo lee."}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <span className="inline-flex h-11 items-center rounded-[10px] border border-dashed border-[#C9CFD6]/70 px-4 text-xs text-[#C9CFD6]">
                {isEn ? "App Store · Coming soon" : "App Store · Próximamente"}
              </span>
              <span className="inline-flex h-11 items-center rounded-[10px] border border-dashed border-[#C9CFD6]/70 px-4 text-xs text-[#C9CFD6]">
                {isEn ? "Google Play · Coming soon" : "Google Play · Próximamente"}
              </span>
            </div>
          </section>
        </div>

        {storeEnabled && storeCards.length > 0 && (
          <section className="mt-16">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="ma-serif m-0 text-[34px]">
                {isEn ? "From the store" : "De la tienda"}
              </h2>
              <Link
                href={localizePath("/tienda", locale)}
                className="ma-meta no-underline hover:underline"
              >
                {isEn ? "Visit the store" : "Ver la tienda"}
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
              {storeCards.slice(0, 4).map((item) => (
                <ProductCard key={item.id} item={item} />
              ))}
            </div>
          </section>
        )}
        </div>
      </main>
    </MemberShell>
  );
}
