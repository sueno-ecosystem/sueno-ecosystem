export const DEFAULT_SITE_URL = "https://galenesleep.com";
export const DEFAULT_ADMIN_URL = "https://admin.galenesleep.com";
export const DEFAULT_MEDIA_BASE_URL = "https://media.galenesleep.com";
export const GALENE_SUPPORT_EMAIL = "soporte@galenesleep.com";
export const GALENE_HELLO_EMAIL = "hola@galenesleep.com";

function isAllowedOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase();
    if (host === "galenesleep.com" || host === "www.galenesleep.com") {
      return true;
    }
    if (host === "localhost" || host === "127.0.0.1") return true;
    if (
      host.endsWith(".vercel.app") &&
      (host.startsWith("sueno-ecosystem") ||
        host.startsWith("ecosystem") ||
        host.startsWith("galene"))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Returns the canonical public site URL (no trailing slash).
 * NEXT_PUBLIC_SITE_URL always takes priority. A request origin is only used
 * when the env var is unset and the origin matches our strict allowlist.
 */
export function getSiteUrl(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured && isAllowedOrigin(configured)) return configured;

  if (requestOrigin && isAllowedOrigin(requestOrigin)) {
    return requestOrigin.replace(/\/+$/, "");
  }

  if (process.env.VERCEL_ENV === "preview") {
    const vercelUrl = process.env.VERCEL_URL?.trim().replace(/\/+$/, "");
    if (vercelUrl && isAllowedOrigin(`https://${vercelUrl}`)) {
      return `https://${vercelUrl}`;
    }
  }

  return DEFAULT_SITE_URL;
}

export function getAdminUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ADMIN_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_ADMIN_URL
  );
}

export function getMediaBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_MEDIA_BASE_URL
  );
}
