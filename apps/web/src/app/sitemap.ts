import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";
import { createPublicSupabase } from "@/lib/store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${base}/comunidad`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${base}/aprende`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${base}/privacy`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  // Include published FREE posts only (members-only posts stay noindex and out of sitemap).
  const supabase = createPublicSupabase();
  if (supabase) {
    const { data: freePosts } = await supabase
      .from("posts")
      .select("slug, updated_at, published_at")
      .eq("access", "free")
      .order("published_at", { ascending: false })
      .limit(100);

    for (const p of freePosts ?? []) {
      entries.push({
        url: `${base}/comunidad/${p.slug}`,
        lastModified: p.updated_at || p.published_at || undefined,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  return entries;
}
