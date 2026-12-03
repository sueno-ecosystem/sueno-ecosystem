const FALLBACK_SITE_URL = "https://galenerituals.com";

function isAllowedOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    const host = url.hostname.toLowerCase();
    if (
      host === "galenerituals.com" ||
      host === "www.galenerituals.com" ||
      host === "galenesleep.com" ||
      host === "www.galenesleep.com"
    ) {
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
  if (configured) return configured;

  if (requestOrigin && isAllowedOrigin(requestOrigin)) {
    return requestOrigin.replace(/\/+$/, "");
  }

  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/\/+$/, "");
  if (vercelUrl && isAllowedOrigin(`https://${vercelUrl}`)) {
    return `https://${vercelUrl}`;
  }

  return FALLBACK_SITE_URL;
}
