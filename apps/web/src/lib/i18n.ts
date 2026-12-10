export type Locale = "es" | "en";

export const LOCALE_COOKIE = "galene_locale";
export const LOCALE_HEADER = "x-galene-locale";

/**
 * Bidirectional route mapping between internal Next.js App Router paths
 * and their English (/en/...) counterparts.
 */
const STATIC_TO_EN: Record<string, string> = {
  "/": "/en",
  "/tienda": "/en/store",
  "/comunidad": "/en/community",
  "/aprende": "/en/learn",
  "/inicio": "/en/home",
  "/join": "/en/join",
  "/entrar": "/en/join",
  "/account": "/en/account",
  "/cuenta": "/en/account",
  "/account/pedidos": "/en/account/orders",
  "/cuenta/pedidos": "/en/account/orders",
  "/privacy": "/en/privacy",
  "/privacidad": "/en/privacy",
  "/terminos": "/en/terms",
  "/bienvenida": "/en/welcome",
  "/thanks": "/en/thanks",
  "/gracias": "/en/thanks",
  "/claim": "/en/claim",
};

const STATIC_EN_TO_INTERNAL: Record<string, string> = {
  "/en": "/",
  "/en/store": "/tienda",
  "/en/community": "/comunidad",
  "/en/learn": "/aprende",
  "/en/home": "/inicio",
  "/en/join": "/join",
  "/en/account": "/account",
  "/en/account/orders": "/account/pedidos",
  "/en/privacy": "/privacy",
  "/en/terms": "/terminos",
  "/en/welcome": "/bienvenida",
  "/en/thanks": "/thanks",
  "/en/claim": "/claim",
};

const SPANISH_ALIASES_TO_INTERNAL: Record<string, string> = {
  "/entrar": "/join",
  "/cuenta": "/account",
  "/cuenta/pedidos": "/account/pedidos",
  "/privacidad": "/privacy",
  "/gracias": "/thanks",
};

function splitPathParts(raw: string): { pathname: string; suffix: string } {
  const match = raw.match(/^([^?#]*)(.*)$/);
  const pathname = (match?.[1] || "/").replace(/\/+$/, "") || "/";
  const suffix = match?.[2] || "";
  return { pathname, suffix };
}

/**
 * Convert an internal canonical path (e.g. "/tienda", "/comunidad/foo", "/terminos")
 * into the localized public URL for `locale`.
 */
export function localizePath(path: string, locale: Locale): string {
  if (!path.startsWith("/")) return path;
  const { pathname, suffix } = splitPathParts(path);

  if (locale === "es") {
    const internal = resolveEnToInternal(pathname) ?? pathname;
    return `${internal}${suffix}`;
  }

  // Already an /en path
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    return `${pathname}${suffix}`;
  }

  if (STATIC_TO_EN[pathname]) {
    return `${STATIC_TO_EN[pathname]}${suffix}`;
  }

  if (pathname.startsWith("/tienda/")) {
    return `/en/store/${pathname.slice("/tienda/".length)}${suffix}`;
  }
  if (pathname.startsWith("/comunidad/")) {
    return `/en/community/${pathname.slice("/comunidad/".length)}${suffix}`;
  }

  return `/en${pathname}${suffix}`;
}

/**
 * Resolve an incoming `/en...` URL to its internal Next.js App Router path.
 * Returns null if the path is not an English route.
 */
export function resolveEnToInternal(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean !== "/en" && !clean.startsWith("/en/")) return null;

  if (STATIC_EN_TO_INTERNAL[clean]) {
    return STATIC_EN_TO_INTERNAL[clean];
  }
  if (clean.startsWith("/en/store/")) {
    return `/tienda/${clean.slice("/en/store/".length)}`;
  }
  if (clean.startsWith("/en/community/")) {
    return `/comunidad/${clean.slice("/en/community/".length)}`;
  }

  // Fallback: strip /en prefix
  return clean.slice(3) || "/";
}

/**
 * Resolve Spanish vanity aliases (e.g. /privacidad -> /privacy, /entrar -> /join).
 */
export function resolveSpanishAlias(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return SPANISH_ALIASES_TO_INTERNAL[clean] ?? null;
}

/**
 * Switch any current browser pathname to the equivalent URL in `targetLocale`.
 */
export function switchLocalePath(currentPath: string, targetLocale: Locale): string {
  const { pathname, suffix } = splitPathParts(currentPath);
  const internal =
    resolveEnToInternal(pathname) ?? resolveSpanishAlias(pathname) ?? pathname;
  return localizePath(`${internal}${suffix}`, targetLocale);
}
