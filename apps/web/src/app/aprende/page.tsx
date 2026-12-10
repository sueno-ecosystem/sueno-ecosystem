import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { AprendeClient } from "@/components/member/AprendeClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Aprende — Galene",
  description:
    "Videos cortos para entender tu noche. Lecciones gratuitas y biblioteca completa para miembros.",
};

export default async function AprendePage() {
  await connection();
  const [member, supabase] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
  ]);

  if (!member.userId) {
    redirect("/join?next=/aprende");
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

  const mediaBaseUrl =
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "https://media.galenesleep.com";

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
        />
      </main>
    </MemberShell>
  );
}
