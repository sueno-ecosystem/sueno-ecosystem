import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, LOCALE_HEADER, type Locale } from "@/lib/i18n";

export async function getRequestLocale(): Promise<Locale> {
  try {
    const h = await headers();
    const headerLocale = h.get(LOCALE_HEADER);
    if (headerLocale === "en" || headerLocale === "es") {
      return headerLocale;
    }
    const c = await cookies();
    const cookieLocale = c.get(LOCALE_COOKIE)?.value;
    if (cookieLocale === "en") return "en";
  } catch {
    // Fallback to Spanish during static analysis or outside request scope
  }
  return "es";
}
