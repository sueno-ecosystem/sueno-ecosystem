import type { NextConfig } from "next";

const r2AccountId = process.env.R2_ACCOUNT_ID?.trim();
const r2Origin =
  r2AccountId && /^[a-z0-9]{16,64}$/i.test(r2AccountId)
    ? `https://${r2AccountId}.r2.cloudflarestorage.com`
    : null;

const mediaOrigins = [
  "'self'",
  "https://media.galenesleep.com",
  "https://media.galenerituals.com",
  ...(r2Origin ? [r2Origin] : []),
].join(" ");

const adminCspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://media.galenesleep.com https://media.galenerituals.com https://*.supabase.co https://lh3.googleusercontent.com${r2Origin ? ` ${r2Origin}` : ""}`,
  `media-src ${mediaOrigins}`,
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co https://*.r2.cloudflarestorage.com https://media.galenesleep.com https://media.galenerituals.com${r2Origin ? ` ${r2Origin}` : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: adminCspHeader },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
