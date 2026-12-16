import "server-only";

import type { Metadata } from "next";
import { localizePath, type Locale } from "@/lib/i18n";
import { getMediaBaseUrl } from "@/lib/site";
import { getSiteContentMap } from "@/lib/site-content";

export interface SiteSeoDefaults {
  homeTitle: string;
  homeDescription: string;
  titleTemplate: string;
  siteName: string;
  ogImageUrl: string | null;
}

export const FALLBACK_SEO: Record<Locale, SiteSeoDefaults> = {
  es: {
    homeTitle: "Galene — Noches en calma. Días enteros.",
    homeDescription:
      "La casa del descanso femenino. Diario de las 4am, lecciones breves y descanso pensado para mujeres.",
    titleTemplate: "%s · Galene",
    siteName: "Galene",
    ogImageUrl: null,
  },
  en: {
    homeTitle: "Galene — Calm nights. Whole days.",
    homeDescription:
      "The home of women's rest. The 4am Journal, short lessons, and calm built for women.",
    titleTemplate: "%s · Galene",
    siteName: "Galene",
    ogImageUrl: null,
  },
};

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLen);
}

function buildSafeMediaUrl(rawKey: unknown): string | null {
  if (typeof rawKey !== "string") return null;
  const clean = rawKey.trim().replace(/^\/+/, "");
  if (!clean || clean.includes("..") || /^https?:\/\//i.test(clean)) return null;
  const base = getMediaBaseUrl();
  return base ? `${base}/${clean}` : null;
}

export function formatPageTitle(pageTitle: string, template: string): string {
  const cleanPage = pageTitle.trim();
  const cleanTemplate = template.trim() || "%s · Galene";
  if (!cleanPage) return cleanTemplate.replace("%s", "").replace(/^[\s·—|–-]+|[\s·—|–-]+$/g, "");
  return cleanTemplate.includes("%s")
    ? cleanTemplate.replace("%s", cleanPage)
    : `${cleanPage} · ${cleanTemplate}`;
}

export async function getSiteSeo(
  locale: Locale,
  preview = false
): Promise<SiteSeoDefaults> {
  const fallback = FALLBACK_SEO[locale];
  try {
    const { map } = await getSiteContentMap(["site.seo"], locale, preview);
    const obj = map["site.seo"] ?? {};

    const homeTitle = cleanText(obj.home_title, 120) || fallback.homeTitle;
    const homeDescription = cleanText(obj.home_description, 160) || fallback.homeDescription;
    const titleTemplate = cleanText(obj.title_template, 80) || fallback.titleTemplate;
    const siteName = cleanText(obj.site_name, 60) || fallback.siteName;

    let ogImageUrl = buildSafeMediaUrl(obj.og_image_key);
    if (!ogImageUrl && locale === "en") {
      const esMap = await getSiteContentMap(["site.seo"], "es", preview);
      ogImageUrl = buildSafeMediaUrl(esMap.map["site.seo"]?.og_image_key);
    }

    return {
      homeTitle,
      homeDescription,
      titleTemplate,
      siteName,
      ogImageUrl,
    };
  } catch {
    return fallback;
  }
}

export function buildPageMetadata(opts: {
  seo: SiteSeoDefaults;
  locale: Locale;
  path: string;
  pageTitle?: string | null;
  overrideTitle?: string | null;
  description?: string | null;
  isHome?: boolean;
  ogType?: "website" | "article";
  ogImageUrl?: string | null;
  publishedTime?: string | null;
  robots?: Metadata["robots"];
}): Metadata {
  const {
    seo,
    locale,
    path,
    pageTitle,
    overrideTitle,
    description,
    isHome = false,
    ogType = "website",
    ogImageUrl,
    publishedTime,
    robots,
  } = opts;

  const title = isHome
    ? seo.homeTitle
    : overrideTitle?.trim()
      ? overrideTitle.trim()
      : formatPageTitle(pageTitle || seo.siteName, seo.titleTemplate);

  const finalDescription = description?.trim() || seo.homeDescription;
  const canonical = localizePath(path, locale);
  const image = ogImageUrl || seo.ogImageUrl;

  return {
    title,
    description: finalDescription,
    ...(robots ? { robots } : {}),
    alternates: { canonical },
    openGraph: {
      title,
      description: finalDescription,
      url: canonical,
      siteName: seo.siteName,
      type: ogType,
      locale: locale === "en" ? "en_US" : "es_CO",
      ...(ogType === "article" && publishedTime ? { publishedTime } : {}),
      ...(image ? { images: [{ url: image, width: 1200, height: 630 }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description: finalDescription,
      ...(image ? { images: [image] } : {}),
    },
  };
}
