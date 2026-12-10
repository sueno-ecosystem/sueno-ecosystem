import { NextResponse, type NextRequest } from "next/server";
import {
  LOCALE_COOKIE,
  LOCALE_HEADER,
  resolveEnToInternal,
  resolveSpanishAlias,
} from "@/lib/i18n";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. English routes (/en, /en/store, /en/community, /en/terms, ...)
  const enInternal = resolveEnToInternal(pathname);
  if (enInternal) {
    const requestHeaders = new Headers(request.headers);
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
    return response;
  }

  // 2. Spanish vanity aliases (/entrar, /privacidad, /cuenta, /gracias, ...)
  const esInternal = resolveSpanishAlias(pathname);
  if (esInternal) {
    const requestHeaders = new Headers(request.headers);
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
    return response;
  }

  // 3. Default Spanish routes
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(LOCALE_HEADER, "es");
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api/|auth/|ingest/|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|css|js|map)$).*)",
  ],
};
