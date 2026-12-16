import type { MetadataRoute } from "next";
import { localizePath } from "@/lib/i18n";
import { getSiteUrl } from "@/lib/site";
import { createPublicSupabase } from "@/lib/store";

function buildAlternates(base: string, path: string): { languages: { es: string; en: string } } {
  return {
    languages: {
      es: `${base}${localizePath(path, "es")}`,
      en: `${base}${localizePath(path, "en")}`,
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();

  const staticRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "weekly", priority: 1 },
    { path: "/comunidad", changeFrequency: "daily", priority: 0.8 },
    { path: "/aprende", changeFrequency: "weekly", priority: 0.7 },
    { path: "/privacy", changeFrequency: "monthly", priority: 0.3 },
    { path: "/terminos", changeFrequency: "monthly", priority: 0.3 },
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${base}${localizePath(route.path, "es")}`,
    alternates: buildAlternates(base, route.path),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // Include published FREE posts only (members-only posts and gated store routes stay out of sitemap).
  const supabase = createPublicSupabase();
  if (supabase) {
    const { data: freePosts } = await supabase
      .from("posts")
      .select("slug, updated_at, published_at")
      .eq("access", "free")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .limit(100);

    for (const p of freePosts ?? []) {
      const postPath = `/comunidad/${p.slug}`;
      entries.push({
        url: `${base}${localizePath(postPath, "es")}`,
        alternates: buildAlternates(base, postPath),
        lastModified: p.updated_at || p.published_at || undefined,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  return entries;
}
