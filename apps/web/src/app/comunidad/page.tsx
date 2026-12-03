import { connection } from "next/server";
import type { Metadata } from "next";
import { createWebServerSupabase, getMemberContext } from "@/lib/member-server";
import { isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import {
  ComunidadFeedClient,
  type PostTeaser,
} from "@/components/member/ComunidadFeedClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Comunidad — Galene",
  description:
    "Escritos, episodios del podcast y videos semanales de Galene. Acompaña, no diagnostica.",
};

export default async function ComunidadPage() {
  await connection();
  const [member, supabase] = await Promise.all([
    getMemberContext(),
    createWebServerSupabase(),
  ]);

  const [{ data: teasers }, { data: pillars }, likedRes] = supabase
    ? await Promise.all([
        supabase.rpc("list_post_teasers", { p_limit: 50 }),
        supabase
          .from("pillars")
          .select("slug, title, title_es")
          .order("sort", { ascending: true }),
        member.userId
          ? supabase.from("post_likes").select("post_id").eq("user_id", member.userId)
          : Promise.resolve({ data: [] }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const likedPostIds = (likedRes.data ?? []).map((r) => r.post_id);
  const mediaBaseUrl =
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "https://media.galenesleep.com";

  return (
    <MemberShell
      active="comunidad"
      firstName={member.firstName}
      storeEnabled={isStoreEnabled()}
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-11">
        <ComunidadFeedClient
          teasers={(teasers ?? []) as PostTeaser[]}
          pillars={pillars ?? []}
          mediaBaseUrl={mediaBaseUrl}
          isMember={member.isMember}
          likedPostIds={likedPostIds}
        />
      </main>
    </MemberShell>
  );
}
