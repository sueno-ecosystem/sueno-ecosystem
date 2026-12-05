import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { getSiteContentMap } from "@/lib/site-content";
import "@/app/member-area.css";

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
    title: "Membresía y pagos",
    body: "Los pagos se procesan a través de Stripe. Puedes revisar tus pedidos y gestionar tu cuenta en cualquier momento desde Mi cuenta.",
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
  const { map, publishedKeys, isPreview } = await getSiteContentMap(
    ["legal.terminos", "legal.company"],
    "es",
    query.preview === "1"
  );

  const doc = map["legal.terminos"];
  const company = map["legal.company"];
  const isPublished = publishedKeys.has("legal.terminos");
  const intro =
    typeof doc?.intro === "string" && doc.intro.trim()
      ? doc.intro.trim()
      : "Condiciones claras sobre el uso de Galene, tu membresía y tus compras.";
  const llcName =
    typeof company?.llc_name === "string" && company.llc_name.trim()
      ? company.llc_name.trim()
      : null;
  const sections = extractSections(doc?.sections);

  return (
    <div className="ma-pg">
      <div className="ma-night pb-14">
        <header className="flex items-center justify-between px-[max(24px,4vw)] py-6">
          <Link href="/" className="ma-mark text-[#F6F1E9]">
            GALENE
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-5 text-[13px] text-[#C9CFD6]">
            <Link href="/privacy" className="no-underline hover:text-[#F6F1E9]">
              Privacidad
            </Link>
            <Link href="/inicio" className="no-underline hover:text-[#F6F1E9]">
              Inicio
            </Link>
          </nav>
        </header>

        <div className="mx-auto max-w-[820px] px-[max(24px,4vw)] pt-6">
          {(!isPublished || isPreview) && (
            <span className="inline-block rounded-full bg-[#B8893E]/20 px-3 py-1 text-xs text-[#e9cd92]">
              {isPreview
                ? "Vista previa de borrador (solo admin)"
                : "Borrador · pendiente de revisión legal"}
            </span>
          )}
          <h1 className="ma-serif mt-4 text-[clamp(42px,5vw,68px)] leading-[1.04]">
            Términos de uso
          </h1>
          <p className="mt-4 max-w-[54ch] text-[17px] text-[#C9CFD6]">{intro}</p>
          {llcName && (
            <p className="mt-2 text-xs text-[#C9CFD6]/80">Operado por {llcName}</p>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-[820px] flex-1 px-[max(24px,4vw)] pb-24 pt-10">
        {sections.map((sec, idx) => (
          <section key={`${sec.title}-${idx}`} className="border-t border-[#E6E0D6] py-8">
            <p className="ma-cap text-[#B8893E]">{String(idx + 1).padStart(2, "0")}</p>
            <h2 className="ma-serif mt-2 text-[30px] leading-[1.15]">{sec.title}</h2>
            <p className="mt-3 max-w-[64ch] whitespace-pre-line text-[16px] leading-relaxed text-[#33384f]">
              {sec.body}
            </p>
          </section>
        ))}
      </main>
    </div>
  );
}
