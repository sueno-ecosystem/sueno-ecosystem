import { NextResponse, type NextRequest } from "next/server";
import {
  LOCALE_COOKIE,
  LOCALE_HEADER,
  localizePath,
  resolveEnToInternal,
  resolveSpanishAlias,
  type Locale,
} from "@/lib/i18n";

const r2AccountId = process.env.R2_ACCOUNT_ID?.trim();
const r2Origin =
  r2AccountId && /^[a-z0-9]{16,64}$/i.test(r2AccountId)
    ? `https://${r2AccountId}.r2.cloudflarestorage.com`
    : null;

function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com https://js.stripe.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://media.galenesleep.com https://*.supabase.co https://lh3.googleusercontent.com",
    "font-src 'self' data:",
    `connect-src 'self' https://challenges.cloudflare.com https://api.stripe.com https://us.i.posthog.com https://us-assets.i.posthog.com https://*.supabase.co wss://*.supabase.co https://media.galenesleep.com${r2Origin ? ` ${r2Origin}` : ""}`,
    "frame-src https://challenges.cloudflare.com https://checkout.stripe.com https://js.stripe.com",
    "worker-src 'self' blob:",
    `media-src 'self' https://media.galenesleep.com${r2Origin ? ` ${r2Origin}` : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
  ].join("; ");
}

function applySecurityHeaders(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload"
  );
  return response;
}

const SKIP_LOCALE_RE =
  /^\/(?:api\/|auth\/|ingest\/|robots\.txt$|sitemap\.xml$|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|css|js|map)$)/i;

const BOT_UA_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|twitterbot|whatsapp|linkedinbot|applebot|google-inspectiontool|lighthouse/i;

const SPANISH_COUNTRIES = new Set([
  "ES", "MX", "CO", "AR", "PE", "VE", "CL", "EC", "GT", "CU",
  "BO", "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ",
]);

const ENGLISH_COUNTRIES = new Set(["US", "GB", "CA", "AU", "NZ", "IE"]);

function isBotRequest(request: NextRequest): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return BOT_UA_RE.test(ua);
}

function detectPreferredLocale(request: NextRequest): Locale {
  const acceptLang = request.headers.get("accept-language");
  if (acceptLang) {
    const candidates = acceptLang
      .split(",")
      .map((part) => {
        const [rawTag, ...params] = part.trim().split(";");
        const tag = rawTag?.trim().toLowerCase() ?? "";
        const qParam = params.find((p) => p.trim().toLowerCase().startsWith("q="));
        const q = qParam ? Number.parseFloat(qParam.split("=")[1] ?? "1") : 1;
        return { tag, q: Number.isFinite(q) ? q : 0 };
      })
      .filter((c) => c.tag && c.q > 0)
      .sort((a, b) => b.q - a.q);

    for (const c of candidates) {
      const primary = c.tag.split("-")[0];
      if (primary === "en") return "en";
      if (primary === "es") return "es";
    }
  }

  const country = request.headers.get("x-vercel-ip-country")?.trim().toUpperCase();
  if (country) {
    if (SPANISH_COUNTRIES.has(country)) return "es";
    if (ENGLISH_COUNTRIES.has(country)) return "en";
  }

  return "es";
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  if (SKIP_LOCALE_RE.test(pathname)) {
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(response, csp);
  }

  // 1. English routes (/en, /en/store, /en/community, /en/terms, ...)
  const enInternal = resolveEnToInternal(pathname);
  if (enInternal) {
    requestHeaders.set(LOCALE_HEADER, "en");

    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = enInternal;

    const response = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
    response.cookies.set(LOCALE_COOKIE, "en", {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return applySecurityHeaders(response, csp);
  }

  // 2. Spanish vanity aliases (/entrar, /privacidad, /cuenta, /gracias, ...)
  const esInternal = resolveSpanishAlias(pathname);
  if (esInternal) {
    requestHeaders.set(LOCALE_HEADER, "es");

    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = esInternal;

    const response = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
    response.cookies.set(LOCALE_COOKIE, "es", {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return applySecurityHeaders(response, csp);
  }

  // 3. Default Spanish routes (auto-redirect first-time English browsers, never bots)
  const isNavMethod = request.method === "GET" || request.method === "HEAD";
  const isPrefetch =
    Boolean(request.headers.get("next-router-prefetch")) ||
    request.headers.get("purpose") === "prefetch";
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;

  if (isNavMethod && !isPrefetch && !isBotRequest(request)) {
    if (cookieLocale === "en" && pathname === "/") {
      const redirectUrl = new URL(`/en${request.nextUrl.search}`, request.url);
      const redirectRes = NextResponse.redirect(redirectUrl, 307);
      redirectRes.headers.append("Vary", "Accept-Language");
      return applySecurityHeaders(redirectRes, csp);
    }
    if (!cookieLocale && detectPreferredLocale(request) === "en") {
      const target = localizePath(`${pathname}${request.nextUrl.search}`, "en");
      const redirectUrl = new URL(target, request.url);
      const redirectRes = NextResponse.redirect(redirectUrl, 307);
      redirectRes.headers.append("Vary", "Accept-Language");
      return applySecurityHeaders(redirectRes, csp);
    }
  }

  requestHeaders.set(LOCALE_HEADER, "es");
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.append("Vary", "Accept-Language");
  return applySecurityHeaders(response, csp);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|apple-icon|opengraph-image|twitter-image|sitemap\\.xml|robots\\.txt|manifest\\.(?:webmanifest|json)|.*\\.(?:xml|txt|ico|webmanifest)$).*)",
  ],
};
