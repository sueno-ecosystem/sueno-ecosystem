import type { NextConfig } from "next";

const posthogHost = (process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/+$/, "");
const posthogAssetsHost = posthogHost.includes(".eu.")
  ? "https://eu-assets.i.posthog.com"
  : "https://us-assets.i.posthog.com";

const r2AccountId = process.env.R2_ACCOUNT_ID?.trim();
const r2Origin =
  r2AccountId && /^[a-z0-9]{16,64}$/i.test(r2AccountId)
    ? `https://${r2AccountId}.r2.cloudflarestorage.com`
    : null;

const mediaSrc = [
  "'self'",
  "https://media.galenesleep.com",
  "https://media.galenerituals.com",
  ...(r2Origin ? [r2Origin] : []),
].join(" ");

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.stripe.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://media.galenesleep.com https://media.galenerituals.com https://*.supabase.co https://lh3.googleusercontent.com",
  `media-src ${mediaSrc}`,
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co https://api.stripe.com https://challenges.cloudflare.com https://media.galenesleep.com https://media.galenerituals.com${r2Origin ? ` ${r2Origin}` : ""}`,
  "frame-src https://js.stripe.com https://checkout.stripe.com https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
].join("; ");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  skipTrailingSlashRedirect: true,
  async headers() {
    const noStore = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/claim", headers: noStore },
      { source: "/account", headers: noStore },
      { source: "/account/:path*", headers: noStore },
      { source: "/auth/:path*", headers: noStore },
      { source: "/api/auth/:path*", headers: noStore },
      { source: "/api/claim", headers: noStore },
      { source: "/api/account/:path*", headers: noStore },
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: `${posthogAssetsHost}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${posthogHost}/:path*`,
      },
    ];
  },
};

export default nextConfig;
