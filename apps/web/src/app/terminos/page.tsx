import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getSiteContentMap } from "@/lib/site-content";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { isStoreEnabled } from "@/lib/store";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const seo = await getSiteSeo(locale);
  const isEn = locale === "en";
  return buildPageMetadata({
    seo,
    locale,
    path: "/terminos",
    pageTitle: isEn ? "Terms" : "Términos",
    description: isEn
      ? "Terms of use, purchases, and clear boundaries for Galene."
      : "Condiciones de uso, compras y alcances educativos de Galene.",
  });
}

interface LegalSection {
  title: string;
  body: string;
}

const FALLBACK_SECTIONS_ES: LegalSection[] = [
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

const FALLBACK_SECTIONS_EN: LegalSection[] = [
  {
    title: "What Galene is",
    body: "Galene offers educational companionship, community, and physical objects designed for the night. It does not replace medical care and never provides diagnoses or medication taper schedules.",
  },
  {
    title: "Orders and payments",
    body: "Store payments are processed securely through Stripe. You can check your order status and manage your account details anytime in My account.",
  },
  {
    title: "Shipping and returns",
    body: "Each physical product lists its shipping timeline and return terms on its store page. If you ever need help with an order, write to us and we will resolve it with you.",
  },
  {
    title: "Community and care",
    body: "Our community is a respectful space. We may hide or remove comments that break our guidelines or offer personalized medical advice.",
  },
];

function extractSections(raw: unknown, fallback: LegalSection[]): LegalSection[] {
  if (!Array.isArray(raw)) return fallback;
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
  return parsed.length > 0 ? parsed : fallback;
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
  const isEn = locale === "en";

  const doc = map["legal.terminos"];
  const company = map["legal.company"];
  const isPublished = publishedKeys.has("legal.terminos");
  const intro =
    typeof doc?.intro === "string" && doc.intro.trim()
      ? doc.intro.trim()
      : isEn
        ? "Clear terms on how Galene works, your account, and your purchases in the store."
        : "Condiciones claras sobre el uso de Galene, tu cuenta y tus compras en la tienda.";
  const llcName =
    typeof company?.llc_name === "string" && company.llc_name.trim()
      ? company.llc_name.trim()
      : null;
  const sections = extractSections(
    doc?.sections,
    isEn ? FALLBACK_SECTIONS_EN : FALLBACK_SECTIONS_ES
  );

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
              ? isEn
                ? "Draft preview (admin only)"
                : "Vista previa de borrador (solo admin)"
              : isEn
                ? "Draft · pending legal review"
                : "Borrador · pendiente de revisión legal"}
          </p>
        )}

        <h1 className="pg-serif pg-privacy-h1">
          {isEn ? "Terms & conditions" : "Términos y condiciones"}
        </h1>
        <p className="pg-terminos-lead">{intro}</p>

        <div className="pg-privacy-split">
          <nav
            className="pg-hide-sm pg-privacy-toc"
            aria-label={isEn ? "Sections" : "Secciones"}
          >
            {sections.map((s, idx) => (
              <a key={idx} href={`#t${idx}`}>
                {s.title}
              </a>
            ))}
            <a href="#t-contacto">{isEn ? "Contact" : "Contacto"}</a>
          </nav>

          <div>
            {sections.map((s, idx) => (
              <section key={idx} id={`t${idx}`} className="pg-privacy-sec">
                <h2 className="pg-serif">{s.title}</h2>
                <p>{s.body}</p>
              </section>
            ))}

            <section id="t-contacto" className="pg-privacy-sec">
              <h2 className="pg-serif">{isEn ? "Contact" : "Contacto"}</h2>
              <p>
                <a href="mailto:soporte@galenesleep.com">soporte@galenesleep.com</a>{" "}
                ·{" "}
                {llcName ? (
                  <span>{llcName}</span>
                ) : (
                  <span className="pg-ph">
                    {isEn
                      ? "[LLC legal name and address]"
                      : "[razón social de la LLC y dirección]"}
                  </span>
                )}
              </p>
              <p style={{ marginTop: "12px" }}>
                {isEn ? (
                  <>
                    You can also read our{" "}
                    <Link href="/en/privacy">privacy policy</Link>.
                  </>
                ) : (
                  <>
                    Consulta también nuestra{" "}
                    <Link href="/privacy">política de privacidad</Link>.
                  </>
                )}
              </p>
            </section>
          </div>
        </div>
      </main>

      {/* Inverse Shadow Transition: Marfil -> Midnight Blue */}
      <div className="mt-10" aria-hidden="true">
        <div
          className="h-12 w-full"
          style={{
            background:
              "linear-gradient(180deg, #F6F1E9 0%, #E6E0D6 14%, #A8AAB8 38%, #464E6D 70%, #1F2340 100%)",
          }}
        />
        <div
          className="px-6 pb-8 pt-4 text-center"
          style={{ background: "linear-gradient(180deg, #1F2340 0%, #181B33 100%)" }}
        >
          <p className="ma-serif m-0 text-[13px] tracking-[0.34em] text-[#F6F1E9]">GALENE</p>
          <p className="mt-1.5 text-[12px] text-[#E9CD92]">
            {isEn
              ? "Galene accompanies your nights · hola@galenesleep.com"
              : "Galene acompaña tus noches · hola@galenesleep.com"}
          </p>
        </div>
      </div>

      <FooterV3 locale={locale} />
    </div>
  );
}
