const FALLBACK_SITE_URL = "https://galenerituals.com";

/**
 * Returns the canonical public site URL (no trailing slash) from NEXT_PUBLIC_SITE_URL,
 * falling back to VERCEL_URL on preview deployments or the production domain.
 */
export function getSiteUrl(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (requestOrigin) return requestOrigin.replace(/\/+$/, "");
  const vercelUrl = process.env.VERCEL_URL?.trim().replace(/\/+$/, "");
  if (vercelUrl) return `https://${vercelUrl}`;
  return FALLBACK_SITE_URL;
}
