import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getSiteContentMap } from "@/lib/site-content";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { isStoreEnabled } from "@/lib/store";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Términos · Galene",
  alternates: { canonical: "/terminos" },
};

interface LegalSection {
  title: string;
  body: string;
}

const FALLBACK_SECTIONS: LegalSection[] = [
  {
    title: "Qué es Galene",
    body: "Galene ofrece acompañamiento educativo, comunidad y productos físicos pensados para la noche. No reemplaza atención médica ni ofrece diagnósticos o planes de suspensión de medicamentos.",
  },
  {
    title: "Compras y pagos",
    body: "Los pagos de nuestra tienda se procesan de forma segura a través de Stripe. Puedes revisar el estado de tus pedidos y gestionar tus datos en cualquier momento desde Mi cuenta.",
  },
  {
    title: "Envíos y devoluciones",
    body: "Cada producto físico detalla sus tiempos de despacho y condiciones de cambio o devolución en su ficha de tienda. Si necesitas ayuda con un pedido, escríbenos y lo resolvemos contigo.",
  },
  {
    title: "Comunidad y respeto",
    body: "La comunidad es un espacio de cuidado. Podemos ocultar o retirar comentarios que incumplan nuestras normas o que contengan recomendaciones médicas personalizadas.",
  },
];

function extractSections(raw: unknown): LegalSection[] {
  if (!Array.isArray(raw)) return FALLBACK_SECTIONS;
  const parsed = raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object" && !Array.isArray(item))
    )
    .map((item) => ({
      title: typeof item.title === "string" ? item.title.trim() : "",
      body: typeof item.body === "string" ? item.body.trim() : "",
    }))
    .filter((item) => item.title.length > 0 && item.body.length > 0);
  return parsed.length > 0 ? parsed : FALLBACK_SECTIONS;
}

export default async function TerminosPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  await connection();
  const query = await searchParams;
  const [locale, member] = await Promise.all([
    getRequestLocale(),
    getMemberContext(),
  ]);
  const { map, publishedKeys, isPreview } = await getSiteContentMap(
    ["legal.terminos", "legal.company"],
    locale,
    query.preview === "1"
  );
  const isSignedIn = Boolean(member.userId);

  const doc = map["legal.terminos"];
  const company = map["legal.company"];
  const isPublished = publishedKeys.has("legal.terminos");
  const intro =
    typeof doc?.intro === "string" && doc.intro.trim()
      ? doc.intro.trim()
      : "Condiciones claras sobre el uso de Galene, tu cuenta y tus compras en la tienda.";
  const llcName =
    typeof company?.llc_name === "string" && company.llc_name.trim()
      ? company.llc_name.trim()
      : null;
  const sections = extractSections(doc?.sections);

  return (
    <div className="pg">
      {isSignedIn ? (
        <MemberHeader
          active="none"
          firstName={member.firstName}
          avatarUrl={member.avatarUrl}
          storeEnabled={isStoreEnabled()}
          isSignedIn
          locale={locale}
        />
      ) : (
        <PageHeaderV3 locale={locale} theme="day" />
      )}
      <main className="pg-privacy-wrap">
        {(!isPublished || isPreview) && (
          <p className="pg-chip pg-terminos-chip">
            {isPreview
              ? "Vista previa de borrador (solo admin)"
              : "Borrador · pendiente de revisión legal"}
          </p>
        )}

        <h1 className="pg-serif pg-privacy-h1">Términos y condiciones</h1>
        <p className="pg-terminos-lead">{intro}</p>

        <div className="pg-privacy-split">
          <nav className="pg-hide-sm pg-privacy-toc" aria-label="Secciones">
            {sections.map((s, idx) => (
              <a key={idx} href={`#t${idx}`}>
                {s.title}
              </a>
            ))}
            <a href="#t-contacto">Contacto</a>
          </nav>

          <div>
            {sections.map((s, idx) => (
              <section key={idx} id={`t${idx}`} className="pg-privacy-sec">
                <h2 className="pg-serif">{s.title}</h2>
                <p>{s.body}</p>
              </section>
            ))}

            <section id="t-contacto" className="pg-privacy-sec">
              <h2 className="pg-serif">Contacto</h2>
              <p>
                <a href="mailto:support@galenerituals.com">support@galenerituals.com</a>{" "}
                ·{" "}
                {llcName ? (
                  <span>{llcName}</span>
                ) : (
                  <span className="pg-ph">[razón social de la LLC y dirección]</span>
                )}
              </p>
              <p style={{ marginTop: "12px" }}>
                Consulta también nuestra{" "}
                <Link href="/privacy">política de privacidad</Link>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <FooterV3 locale={locale} />
    </div>
  );
}
