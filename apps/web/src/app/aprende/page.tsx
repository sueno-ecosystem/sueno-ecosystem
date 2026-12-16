import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { getMediaBaseUrl } from "@/lib/site";
import { isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { AprendeClient } from "@/components/member/AprendeClient";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const seo = await getSiteSeo(locale);
  const isEn = locale === "en";
  return buildPageMetadata({
    seo,
    locale,
    path: "/aprende",
    pageTitle: isEn ? "Learn" : "Aprende",
    description: isEn
      ? "Short videos and calm lessons to understand your nights."
      : "Videos cortos y lecciones breves para entender tus noches.",
  });
}

export default async function AprendePage() {
  await connection();
  const [member, supabase, locale] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
    getRequestLocale(),
  ]);

  if (!member.userId) {
    redirect(localizePath("/join?next=/aprende", locale));
  }

  const [{ data: videos }, { data: pillars }, { data: series }, { data: seriesItems }] =
    supabase
      ? await Promise.all([
          supabase
            .from("videos")
            .select(
              "id, slug, title, title_es, summary, summary_es, pillar, access, duration_seconds, poster_key, captions_key, captions_es_key"
            )
            .eq("status", "published")
            .order("sort", { ascending: true })
            .limit(100),
          supabase
            .from("pillars")
            .select("slug, title, title_es")
            .order("sort", { ascending: true }),
          supabase
            .from("series")
            .select("id, slug, title, title_es, description, description_es, cover_key, pillar, position")
            .eq("status", "published")
            .order("position", { ascending: true })
            .limit(50),
          supabase
            .from("series_items")
            .select("series_id, video_id, position")
            .order("position", { ascending: true })
            .limit(300),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const mediaBaseUrl = getMediaBaseUrl();

  return (
    <MemberShell
      active="aprende"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-11">
        <AprendeClient
          videos={videos ?? []}
          pillars={pillars ?? []}
          series={series ?? []}
          seriesItems={seriesItems ?? []}
          isMember={member.membershipEnabled ? member.isMember : true}
          membershipEnabled={member.membershipEnabled}
          mediaBaseUrl={mediaBaseUrl}
          locale={locale}
        />
      </main>
    </MemberShell>
  );
}
