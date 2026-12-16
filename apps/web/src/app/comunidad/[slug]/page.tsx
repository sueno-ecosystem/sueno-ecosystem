import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site";
import { createPublicSupabase, isSafeExternalUrl, isStoreEnabled, publicMediaUrl } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { RichTextRenderer } from "@/components/member/RichTextRenderer";
import { PostComments } from "@/components/member/PostComments";
import { LikeButton } from "@/components/shared/LikeButton";
import { VideoPlayer } from "@/components/VideoPlayer";
import type { PostTeaser } from "@/components/member/ComunidadFeedClient";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getRequestLocale()]);
  const seo = await getSiteSeo(locale);
  const pub = createPublicSupabase();
  if (!pub) {
    return {
      ...buildPageMetadata({
        seo,
        locale,
        path: `/comunidad/${slug}`,
        pageTitle: locale === "en" ? "Community" : "Comunidad",
        robots: { index: false, follow: false },
      }),
    };
  }

  // Anon RLS returns only published (or due-scheduled) FREE posts.
  // Members-only posts return null here and stay strictly noindex.
  const { data: freePost } = await pub
    .from("posts")
    .select(
      "slug, type, title, title_es, excerpt, excerpt_es, seo_title, seo_description, cover_key, published_at"
    )
    .eq("slug", slug)
    .eq("access", "free")
    .maybeSingle();

  if (!freePost) {
    return {
      ...buildPageMetadata({
        seo,
        locale,
        path: `/comunidad/${slug}`,
        pageTitle: locale === "en" ? "Community" : "Comunidad",
        robots: { index: false, follow: false },
      }),
    };
  }

  const localizedPostTitle =
    locale === "en"
      ? freePost.title || freePost.title_es
      : freePost.title_es || freePost.title;
  const localizedExcerpt =
    locale === "en"
      ? freePost.excerpt || freePost.excerpt_es
      : freePost.excerpt_es || freePost.excerpt;
  const ogImage = publicMediaUrl(freePost.cover_key);

  return buildPageMetadata({
    seo,
    locale,
    path: `/comunidad/${freePost.slug}`,
    pageTitle: localizedPostTitle,
    overrideTitle: freePost.seo_title,
    description: freePost.seo_description || localizedExcerpt || seo.homeDescription,
    ogType: "article",
    ogImageUrl: ogImage,
    publishedTime: freePost.published_at,
    robots: { index: true, follow: true },
  });
}

function formatDateEs(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function ComunidadPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const [{ slug }, member, supabase] = await Promise.all([
    params,
    getMemberContext(),
    createWebServerSupabase(),
  ]);

  if (!member.userId) {
    redirect(`/join?next=${encodeURIComponent(`/comunidad/${slug}`)}`);
  }

  if (!supabase) notFound();

  // Direct RLS query succeeds for free posts or active members / admins
  const { data: fullPost } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  // If RLS hid a members-only post, fall back to teaser metadata (never body)
  let teaser: PostTeaser | null = null;
  if (!fullPost) {
    const { data: teasers } = await supabase.rpc("list_post_teasers", { p_limit: 100 });
    teaser = ((teasers ?? []) as PostTeaser[]).find((t) => t.slug === slug) ?? null;
    if (!teaser) notFound();
  }

  const locked = !fullPost;
  const title = fullPost
    ? fullPost.title_es || fullPost.title
    : teaser!.title_es || teaser!.title;
  const excerpt = fullPost
    ? fullPost.excerpt_es || fullPost.excerpt
    : teaser!.excerpt_es || teaser!.excerpt;
  const coverKey = fullPost ? fullPost.cover_key : teaser!.cover_key;
  const pillar = fullPost ? fullPost.pillar : teaser!.pillar;
  const publishedAt = fullPost ? fullPost.published_at : teaser!.published_at;
  const access = fullPost ? fullPost.access : teaser!.access;
  const coverUrl = publicMediaUrl(coverKey);

  // Optional linked video metadata + likes count + own like status
  const postId = fullPost ? fullPost.id : teaser!.id;
  const linkedVideoId = fullPost?.video_id ?? null;
  const [{ data: linkedVideo }, { data: likeCountRow }, { data: myLikeRow }] =
    await Promise.all([
      linkedVideoId
        ? supabase
            .from("videos")
            .select("id, title, title_es, poster_key, captions_key, captions_es_key")
            .eq("id", linkedVideoId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("post_like_counts")
        .select("likes_count")
        .eq("post_id", postId)
        .maybeSingle(),
      member.userId
        ? supabase
            .from("post_likes")
            .select("post_id")
            .eq("post_id", postId)
            .eq("user_id", member.userId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const initialLikesCount = likeCountRow?.likes_count ?? teaser?.likes_count ?? 0;
  const initialLiked = Boolean(myLikeRow);

  const episodeJsonLd =
    fullPost && fullPost.type === "episode" && fullPost.access === "free"
      ? {
          "@context": "https://schema.org",
          "@type": "PodcastEpisode",
          name: title,
          description: excerpt || undefined,
          url: `${getSiteUrl()}/comunidad/${fullPost.slug}`,
          datePublished: fullPost.published_at || undefined,
          episodeNumber: fullPost.episode_number || undefined,
          timeRequired: fullPost.duration_seconds
            ? `PT${Math.max(1, Math.round(fullPost.duration_seconds / 60))}M`
            : undefined,
          image: coverUrl || undefined,
          partOfSeries: {
            "@type": "PodcastSeries",
            name: "Galene · Diario de las 4am",
            url: `${getSiteUrl()}/comunidad`,
          },
        }
      : null;

  return (
    <MemberShell
      active="comunidad"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn={Boolean(member.userId)}
    >
      {episodeJsonLd && (
        <script type="application/ld+json">
          {JSON.stringify(episodeJsonLd).replace(/</g, "\\u003c")}
        </script>
      )}
      <main className="mx-auto w-full max-w-[760px] px-[max(24px,4vw)] pt-11">
        <Link href="/comunidad" className="ma-meta no-underline hover:underline">
          ← Comunidad
        </Link>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {pillar && <span className="ma-badge ma-b-sel">{pillar}</span>}
          {member.membershipEnabled && access === "members" && (
            <span className="ma-badge ma-b-mem">Solo miembros</span>
          )}
        </div>

        <h1 className="ma-serif mt-3.5 text-[clamp(40px,4.6vw,58px)] leading-[1.05]">
          {fullPost?.type === "episode" && fullPost.episode_number
            ? `Ep. ${fullPost.episode_number} · ${title}`
            : title}
        </h1>

        <div className="mt-5 flex items-center gap-3">
          <span className="ma-av bg-[#B8893E] text-white" aria-hidden="true">
            G
          </span>
          <div>
            <p className="m-0 text-[15px] font-medium text-[#1F2340]">Galene</p>
            <p className="ma-meta m-0">{formatDateEs(publishedAt)}</p>
          </div>
        </div>

        {linkedVideo && !locked ? (
          <div className="mt-8">
            <VideoPlayer
              videoId={linkedVideo.id}
              title={linkedVideo.title_es || linkedVideo.title}
              posterUrl={publicMediaUrl(linkedVideo.poster_key)}
              captionsEnUrl={publicMediaUrl(linkedVideo.captions_key)}
              captionsEsUrl={publicMediaUrl(linkedVideo.captions_es_key)}
            />
          </div>
        ) : coverUrl ? (
          <div className="mt-8 overflow-hidden rounded-[18px] border border-[#E6E0D6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={title} className="max-h-[420px] w-full object-cover" />
          </div>
        ) : null}

        {fullPost && fullPost.type === "episode" && (
          <div className="mt-6 flex flex-wrap gap-3">
            {isSafeExternalUrl(fullPost.youtube_url) && (
              <a
                href={fullPost.youtube_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="ma-pill no-underline"
              >
                Ver en YouTube
              </a>
            )}
            {isSafeExternalUrl(fullPost.apple_podcasts_url) && (
              <a
                href={fullPost.apple_podcasts_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="ma-pill no-underline"
              >
                Apple Podcasts
              </a>
            )}
            {isSafeExternalUrl(fullPost.spotify_url) && (
              <a
                href={fullPost.spotify_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="ma-pill no-underline"
              >
                Spotify
              </a>
            )}
          </div>
        )}

        {locked ? (
          <div className="ma-card mt-9 space-y-4">
            {excerpt && <p className="text-[17px] leading-relaxed text-[#2B3050]">{excerpt}</p>}
            <div className="border-t border-[#E6E0D6] pt-5">
              <p className="ma-cap m-0 text-[#5A6B7E]">Solo miembros</p>
              <p className="mt-2 text-sm text-[#5A6B7E]">
                Este contenido completo y su conversación están reservados para miembros activas de
                Galene.
              </p>
              <div className="mt-4">
                <Link href="/#founding" className="ma-btn-day">
                  Conocer la membresía
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-9">
            <RichTextRenderer body={fullPost.body_es || fullPost.body} />
            <div className="mt-8 rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-sm leading-relaxed text-[#5A6B7E]">
              Galene acompaña, no diagnostica. Si te despiertas así casi todas las noches o te
              sientes muy cansada de día, vale la pena hablarlo con tu médica.
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center gap-4 border-y border-[#E6E0D6] py-3">
          <LikeButton
            postId={postId}
            initialCount={initialLikesCount}
            initialLiked={initialLiked}
            canLike={member.canParticipate}
          />
          <a href="#comentarios" className="ma-meta no-underline hover:text-[#1F2340]">
            Ir a comentarios
          </a>
        </div>

        <PostComments
          postId={postId}
          isMember={member.canParticipate}
          membershipEnabled={member.membershipEnabled}
          firstName={member.firstName}
          commentsEnabled={member.commentsEnabled}
        />
      </main>
    </MemberShell>
  );
}
