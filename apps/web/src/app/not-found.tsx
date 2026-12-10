import Link from "next/link";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import "./pages.css";

export default async function NotFound() {
  const locale = await getRequestLocale();
  const isEn = locale === "en";

  return (
    <div className="pg pg-night pg-404">
      <PageHeaderV3 locale={locale} theme="night" />
      <main className="pg-404-main">
        <p className="pg-cap pg-cap-muted-night">
          {isEn ? "Error 404" : "Error 404"}
        </p>
        <h1 className="pg-serif pg-404-h1">
          {isEn
            ? "This page was lost in the night."
            : "Esta página se perdió en la noche."}
        </h1>
        <p className="pg-404-sub">
          {isEn
            ? "It happens. Not every night is complete. Let's head back to calm."
            : "Pasa. No todas las noches se completan. Volvamos a donde sí hay calma."}
        </p>
        <div className="pg-404-cta">
          <Link className="btn-night" href={localizePath("/", locale)}>
            {isEn ? "Back to home" : "Volver al inicio"}
          </Link>
        </div>
      </main>
      <div aria-hidden="true" className="pg-404-horizon">
        <div className="pg-404-ln-l" />
        <div className="pg-404-ln-r" />
        <div className="pg-404-sea" />
      </div>
      <FooterV3 locale={locale} />
    </div>
  );
}
