import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { getMediaBaseUrl } from "@/lib/site";
import { isStoreEnabled, publicMediaUrl } from "@/lib/store";
import { getPodcastShow, isSafeHttpUrl } from "@/lib/site-content";
import { MemberShell } from "@/components/member/MemberShell";
import {
  ComunidadFeedClient,
  type PostTeaser,
} from "@/components/member/ComunidadFeedClient";

export const instant = false;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const seo = await getSiteSeo(locale, params.preview === "1");
  const isEn = locale === "en";
  return buildPageMetadata({
    seo,
    locale,
    path: "/comunidad",
    pageTitle: isEn ? "Community" : "Comunidad",
    description: isEn
      ? "Articles, podcast episodes, and weekly videos from Galene. Companion, never diagnosis."
      : "Escritos, episodios del podcast y videos semanales de Galene. Acompaña, no diagnostica.",
  });
}

export default async function ComunidadPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  await connection();
  const [member, supabase, query, locale] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
    searchParams,
    getRequestLocale(),
  ]);
  const isEn = locale === "en";
  if (!member.userId) {
    redirect(localizePath("/join?next=/comunidad", locale));
  }
  const preview = query.preview === "1";

  const [{ data: teasers }, { data: pillars }, likedRes, { show: podcastShow }] = supabase
    ? await Promise.all([
        supabase.rpc("list_post_teasers", { p_limit: 50 }),
        supabase
          .from("pillars")
          .select("slug, title, title_es")
          .order("sort", { ascending: true }),
        member.userId
          ? supabase.from("post_likes").select("post_id").eq("user_id", member.userId)
          : Promise.resolve({ data: [] }),
        getPodcastShow(preview),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }, { show: null }];

  const likedPostIds = (likedRes.data ?? []).map((r) => r.post_id);
  const mediaBaseUrl = getMediaBaseUrl();

  const podcastCover = publicMediaUrl(podcastShow?.cover_key ?? null);
  const podcastLinks = [
    { label: "YouTube", href: podcastShow?.youtube_url },
    { label: "Apple Podcasts", href: podcastShow?.apple_url },
    { label: "Spotify", href: podcastShow?.spotify_url },
    { label: "Instagram", href: podcastShow?.instagram_url },
  ].filter((l): l is { label: string; href: string } => isSafeHttpUrl(l.href));

  return (
    <MemberShell
      active="comunidad"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-11">
        {podcastShow && (
          <section className="ma-card mb-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            {podcastCover && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={podcastCover}
                alt={podcastShow.name}
                className="h-20 w-20 shrink-0 rounded-2xl object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="ma-cap text-[#B8893E]">Podcast</p>
              <h2 className="ma-serif mt-1 text-[26px] leading-tight text-[#1F2340]">
                {podcastShow.name}
              </h2>
              {(podcastShow.description_es || podcastShow.description) && (
                <p className="mt-1.5 text-sm leading-relaxed text-[#5A6B7E]">
                  {isEn
                    ? podcastShow.description || podcastShow.description_es
                    : podcastShow.description_es || podcastShow.description}
                </p>
              )}
              {podcastLinks.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {podcastLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-[#E6E0D6] px-3 py-1 text-xs text-[#1F2340] no-underline transition hover:border-[#B8893E]"
                    >
                      {link.label} ↗
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
        <ComunidadFeedClient
          teasers={(teasers ?? []) as PostTeaser[]}
          pillars={pillars ?? []}
          mediaBaseUrl={mediaBaseUrl}
          isMember={member.canParticipate}
          likedPostIds={likedPostIds}
          locale={locale}
        />
      </main>
    </MemberShell>
  );
}
