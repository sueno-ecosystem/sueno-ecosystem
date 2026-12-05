import "server-only";

import type { Json } from "@galene/shared";
import { createWebServerSupabase } from "@/lib/member-server";

export type SiteContentObject = Record<string, unknown>;

export interface PodcastShowPublic {
  name: string;
  author?: string;
  language?: "es" | "en" | "es-en";
  description_es?: string;
  description?: string;
  cover_key?: string | null;
  youtube_url?: string;
  apple_url?: string;
  spotify_url?: string;
  instagram_url?: string;
}

function asObject(raw: Json | null | undefined): SiteContentObject | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  return raw as SiteContentObject;
}

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Fetches published site_content values via the security-definer get_site_content() RPC.
 * When `preview` is true AND the current server-verified user is an admin, reads draft_value
 * directly so admins can preview unpublished edits safely.
 */
export async function getSiteContentMap(
  keys: string[],
  locale: "es" | "en" = "es",
  preview = false
): Promise<{
  map: Record<string, SiteContentObject>;
  publishedKeys: Set<string>;
  isPreview: boolean;
}> {
  const empty = { map: {}, publishedKeys: new Set<string>(), isPreview: false };
  if (keys.length === 0) return empty;

  const supabase = await createWebServerSupabase();
  if (!supabase) return empty;

  if (preview) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: adminOk } = await supabase.rpc("is_admin");
      if (adminOk === true) {
        const { data: rows } = await supabase
          .from("site_content")
          .select("key, draft_value, published_value")
          .eq("locale", locale)
          .in("key", keys);

        const map: Record<string, SiteContentObject> = {};
        const publishedKeys = new Set<string>();
        for (const r of rows ?? []) {
          const obj = asObject(r.draft_value);
          if (obj) map[r.key] = obj;
          if (r.published_value) publishedKeys.add(r.key);
        }
        return { map, publishedKeys, isPreview: true };
      }
    }
  }

  const { data } = await supabase.rpc("get_site_content", {
    p_keys: keys,
    p_locale: locale,
  });

  const map: Record<string, SiteContentObject> = {};
  const publishedKeys = new Set<string>();
  for (const row of data ?? []) {
    const obj = asObject(row.value);
    if (obj) {
      map[row.key] = obj;
      publishedKeys.add(row.key);
    }
  }
  return { map, publishedKeys, isPreview: false };
}

/**
 * Fetches published podcast_show via get_podcast_show() RPC (or draft when verified admin previews).
 */
export async function getPodcastShow(
  preview = false
): Promise<{ show: PodcastShowPublic | null; isPreview: boolean }> {
  const supabase = await createWebServerSupabase();
  if (!supabase) return { show: null, isPreview: false };

  if (preview) {
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: adminOk } = await supabase.rpc("is_admin");
      if (adminOk === true) {
        const { data: row } = await supabase
          .from("podcast_show")
          .select("draft_value")
          .eq("id", 1)
          .maybeSingle();
        const obj = asObject(row?.draft_value);
        if (obj && typeof obj.name === "string") {
          return { show: obj as unknown as PodcastShowPublic, isPreview: true };
        }
      }
    }
  }

  const { data } = await supabase.rpc("get_podcast_show");
  const first = data?.[0];
  const obj = asObject(first?.value);
  if (!obj || typeof obj.name !== "string") {
    return { show: null, isPreview: false };
  }
  return { show: obj as unknown as PodcastShowPublic, isPreview: false };
}
