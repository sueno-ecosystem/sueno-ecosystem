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
import { PostMediaSection } from "@/components/member/PostMediaSection";
import { LikeButton } from "@/components/shared/LikeButton";
import { parseTranscriptCues } from "@/lib/transcript";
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
  const coverUrl = publicMediaUrl(coverKey);

  // Optional linked video metadata + likes count + own like status
  const postId = fullPost ? fullPost.id : teaser!.id;
  const linkedVideoId = fullPost?.video_id ?? null;
  const [{ data: linkedVideo }, { data: likeCountRow }, { data: myLikeRow }] =
    await Promise.all([
      linkedVideoId
        ? supabase
            .from("videos")
            .select("id, title, title_es, poster_key, captions_key, captions_es_key, transcript_cues")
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

  const isEpisode = fullPost?.type === "episode" || teaser?.type === "episode";
  const episodeNumber = fullPost?.episode_number ?? teaser?.episode_number ?? null;
  const isVideoPost = Boolean(linkedVideo && !locked);
  const topLabel = isEpisode ? "PODCAST" : isVideoPost ? "VIDEO" : "ESCRITO";
  const goldSublabel = isEpisode
    ? episodeNumber
      ? `EPISODIO ${episodeNumber}`
      : "PODCAST"
    : pillar
      ? pillar.toUpperCase()
      : "ESCRITO POR GALENE";
  const postRecord = fullPost as Record<string, unknown> | null;
  const videoRecord = linkedVideo as Record<string, unknown> | null;
  const transcriptCues = parseTranscriptCues(
    videoRecord?.transcript_cues ?? postRecord?.transcript_cues
  );
  const audioUrl =
    typeof postRecord?.audio_key === "string"
      ? publicMediaUrl(postRecord.audio_key)
      : null;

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
      <main className="mx-auto w-full max-w-[760px] px-[max(24px,4vw)] pt-8 pb-14">
        {/* Top Bar: Circular Back Arrow + Centered Type Label */}
        <div className="flex items-center justify-between pb-2">
          <Link
            href="/comunidad"
            aria-label="Volver a Comunidad"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] no-underline transition-colors hover:border-[#1F2340]/35"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Link>
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#8A6528]">
            {topLabel}
          </span>
          <span className="w-9" aria-hidden="true" />
        </div>

        {/* Title at Top + Gold Sublabel + Like Pill */}
        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="ma-serif m-0 text-[clamp(34px,4.2vw,50px)] leading-[1.06] text-[#1F2340]">
              {title}
            </h1>
            <p className="m-0 pt-0.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#8A6528]">
              {goldSublabel}
            </p>
          </div>
          <div className="mt-1 shrink-0">
            <LikeButton
              postId={postId}
              initialCount={initialLikesCount}
              initialLiked={initialLiked}
              canLike={member.canParticipate}
            />
          </div>
        </div>

        {isVideoPost && linkedVideo ? (
          <div className="mt-6">
            <PostMediaSection
              mode="video"
              postId={postId}
              title={title}
              isMember={member.canParticipate}
              membershipEnabled={member.membershipEnabled}
              firstName={member.firstName}
              commentsEnabled={member.commentsEnabled}
              cues={transcriptCues}
              video={{
                id: linkedVideo.id,
                posterUrl: publicMediaUrl(linkedVideo.poster_key),
                captionsEnUrl: publicMediaUrl(linkedVideo.captions_key),
                captionsEsUrl: publicMediaUrl(linkedVideo.captions_es_key),
              }}
            />
          </div>
        ) : isEpisode && !locked ? (
          <div className="mt-6 space-y-6">
            <PostMediaSection
              mode="podcast"
              postId={postId}
              title={title}
              isMember={member.canParticipate}
              membershipEnabled={member.membershipEnabled}
              firstName={member.firstName}
              commentsEnabled={member.commentsEnabled}
              cues={transcriptCues}
              audioUrl={audioUrl}
              durationSeconds={fullPost?.duration_seconds}
            />
            {fullPost && (
              <div className="flex flex-wrap gap-3">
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
          </div>
        ) : coverUrl ? (
          <div className="mt-6 overflow-hidden rounded-[18px] border border-[#E6E0D6]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={title} className="max-h-[420px] w-full object-cover" />
          </div>
        ) : null}

        {locked ? (
          <div className="ma-card mt-8 space-y-4">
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
        ) : !isVideoPost && !isEpisode && fullPost ? (
          <>
            <div className="mt-8 border-t border-[#E6E0D6] pt-6">
              <RichTextRenderer body={fullPost.body_es || fullPost.body} />
              <div className="mt-8 rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-sm leading-relaxed text-[#5A6B7E]">
                Galene acompaña, no diagnostica. Si te despiertas así casi todas las noches o te
                sientes muy cansada de día, vale la pena hablarlo con tu médica.
              </div>
            </div>

            <div className="mt-8 border-t border-[#E6E0D6] pt-6">
              <PostComments
                postId={postId}
                isMember={member.canParticipate}
                membershipEnabled={member.membershipEnabled}
                firstName={member.firstName}
                commentsEnabled={member.commentsEnabled}
              />
            </div>
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-sm leading-relaxed text-[#5A6B7E]">
            Galene acompaña, no diagnostica. Si te despiertas así casi todas las noches o te
            sientes muy cansada de día, vale la pena hablarlo con tu médica.
          </div>
        )}
      </main>
    </MemberShell>
  );
}
