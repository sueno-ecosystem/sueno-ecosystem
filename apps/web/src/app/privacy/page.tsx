import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { RingIntro } from "@/components/shared/RingIntro";
import { getSiteContentMap } from "@/lib/site-content";
import "@/app/member-area.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Privacidad · Galene",
  alternates: { canonical: "/privacy" },
};

const SECTIONS = [
  { id: "s0", num: "01", label: "Qué guardamos" },
  { id: "s1", num: "02", label: "Lo que no guardamos" },
  { id: "s2", num: "03", label: "Comentarios en la comunidad" },
  { id: "s3", num: "04", label: "Analítica" },
  { id: "s4", num: "05", label: "Con quién compartimos" },
  { id: "s5", num: "06", label: "Tus derechos" },
];

export default async function PrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  await connection();
  const query = await searchParams;
  const { map, publishedKeys, isPreview } = await getSiteContentMap(
    ["legal.privacy", "legal.company"],
    "es",
    query.preview === "1"
  );
  const privacyDoc = map["legal.privacy"];
  const companyDoc = map["legal.company"];
  const isPublished = publishedKeys.has("legal.privacy");
  const customIntro = typeof privacyDoc?.intro === "string" && privacyDoc.intro.trim() ? privacyDoc.intro.trim() : null;
  const llcName =
    typeof companyDoc?.llc_name === "string" && companyDoc.llc_name.trim()
      ? companyDoc.llc_name.trim()
      : null;

  return (
    <div className="ma-pg">
      {/* Night hero */}
      <div className="ma-night relative overflow-hidden pb-16">
        <header className="flex items-center justify-between px-[max(24px,4vw)] py-6">
          <Link href="/" className="ma-mark text-[#F6F1E9]">
            GALENE
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-5 text-[13px] text-[#C9CFD6]">
            <Link href="/inicio" className="no-underline hover:text-[#F6F1E9]">
              Inicio
            </Link>
            <Link href="/account" className="no-underline hover:text-[#F6F1E9]">
              Mi cuenta
            </Link>
          </nav>
        </header>

        <div className="mx-auto max-w-[1100px] px-[max(24px,4vw)] pt-6">
          <div className="grid items-center gap-12 md:grid-cols-[1fr_340px]">
            <div>
              {(!isPublished || isPreview) && (
                <span className="inline-block rounded-full bg-[#B8893E]/20 px-3 py-1 text-xs text-[#e9cd92]">
                  {isPreview
                    ? "Vista previa de borrador (solo admin)"
                    : "Borrador · pendiente de revisión legal"}
                </span>
              )}
              <h1 className="ma-serif mt-5 text-[clamp(48px,6vw,84px)] leading-[1]">
                Tu privacidad,
                <br />
                en corto.
              </h1>
              <p className="mt-4 max-w-[520px] text-[17px] text-[#C9CFD6]">
                {customIntro ??
                  "Lo que guardamos, lo que no, y lo que puedes hacer con tus datos."}
              </p>
              {llcName && (
                <p className="mt-2 text-xs text-[#C9CFD6]/80">Operado por {llcName}</p>
              )}
            </div>

            <div className="hidden md:block">
              <RingIntro maxWidth={340} priority />
            </div>
          </div>

          <div className="mt-14 grid gap-4 md:grid-cols-3">
            <div className="rounded-[22px] border border-[#C9CFD6]/20 bg-[#F6F1E9]/[0.06] p-6">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <rect x="7" y="2.5" width="12" height="21" rx="3" fill="none" stroke="#B8893E" strokeWidth="1.5" />
                <path d="M11 19.5h4" stroke="#B8893E" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <p className="ma-serif mt-4 text-[26px] leading-[1.15]">
                Tu diario no sale de tu teléfono.
              </p>
              <p className="mt-2 text-[15px] text-[#C9CFD6]">
                Cifrado en tu dispositivo. Ni nosotras podemos leerlo.
              </p>
            </div>

            <div className="rounded-[22px] border border-[#C9CFD6]/20 bg-[#F6F1E9]/[0.06] p-6">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <circle cx="13" cy="13" r="10" fill="none" stroke="#B8893E" strokeWidth="1.5" />
                <path d="M8.5 13h9" stroke="#B8893E" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <p className="ma-serif mt-4 text-[26px] leading-[1.15]">
                Guardamos lo mínimo.
              </p>
              <p className="mt-2 text-[15px] text-[#C9CFD6]">
                Tu correo, tu idioma y tus compras. Nada de salud ni de sueño.
              </p>
            </div>

            <div className="rounded-[22px] border border-[#C9CFD6]/20 bg-[#F6F1E9]/[0.06] p-6">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <rect x="4" y="11" width="18" height="12" rx="3" fill="none" stroke="#B8893E" strokeWidth="1.5" />
                <path d="M8 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#B8893E" strokeWidth="1.5" />
              </svg>
              <p className="ma-serif mt-4 text-[26px] leading-[1.15]">
                No vendemos tus datos.
              </p>
              <p className="mt-2 text-[15px] text-[#C9CFD6]">
                Nunca. Solo los usan quienes nos ayudan a operar.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main sections */}
      <div className="mx-auto max-w-[1100px] flex-1 px-[max(24px,4vw)] pb-24 pt-8">
        <div className="grid gap-12 md:grid-cols-[230px_1fr]">
          <nav
            aria-label="Secciones"
            className="hidden flex-col gap-3.5 pt-11 text-sm md:sticky md:top-6 md:flex md:self-start"
          >
            {SECTIONS.map((s, idx) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`flex items-baseline gap-3 border-l-2 pl-3.5 no-underline transition hover:text-[#1F2340] ${
                  idx === 0
                    ? "border-[#B8893E] text-[#1F2340]"
                    : "border-[#E6E0D6] text-[#5A6B7E]"
                }`}
              >
                <span className="ma-cap text-[10px]">{s.num}</span>
                <span>{s.label}</span>
              </a>
            ))}
          </nav>

          <div>
            <section id="s0" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">01</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">Qué guardamos</h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Solo lo necesario para que Galene funcione.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[15px]">
                  <thead>
                    <tr className="text-xs uppercase tracking-[0.14em] text-[#5A6B7E]">
                      <th className="pb-3 pr-4 font-medium">Dato</th>
                      <th className="pb-3 pr-4 font-medium">Para qué</th>
                      <th className="pb-3 font-medium">Cuánto tiempo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    <tr>
                      <td className="py-3.5 pr-4 align-top">Tu correo y nombre (si nos lo das)</td>
                      <td className="py-3.5 pr-4 align-top">Entrar y escribirte</td>
                      <td className="py-3.5 align-top">Mientras tengas cuenta</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4 align-top">País e idioma</td>
                      <td className="py-3.5 pr-4 align-top">Mostrarte precios y textos correctos</td>
                      <td className="py-3.5 align-top">Mientras tengas cuenta</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4 align-top">Temas que te interesan</td>
                      <td className="py-3.5 pr-4 align-top">Ordenar tu inicio (en tu dispositivo)</td>
                      <td className="py-3.5 align-top">En tu dispositivo</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4 align-top">Pedidos y estado del pago</td>
                      <td className="py-3.5 pr-4 align-top">Tu membresía, compras y recibos</td>
                      <td className="py-3.5 align-top">Lo que exija la ley contable</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4 align-top">
                        Avisos de reposición (si nos pides aviso de stock)
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        Avisarte cuando vuelva una talla o color agotado
                      </td>
                      <td className="py-3.5 align-top">
                        Hasta avisarte o hasta que pidas borrarlo
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s1" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">02</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">Lo que no guardamos</h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Tu Diario de las 4am vive solo en tu teléfono, cifrado. No lo enviamos a nuestros
                servidores y no podemos leerlo. Tampoco guardamos datos de sueño ni de salud. Los
                datos de tu tarjeta los guarda Stripe; nosotros nunca los vemos.
              </p>
            </section>

            <section id="s2" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">03</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">
                Comentarios en la comunidad
              </h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Lo que escribes en la comunidad lo ven otras miembros, solo con tu primer nombre
                (nunca tu correo ni tu identificador de cuenta). Los comentarios no aparecen en
                buscadores y puedes borrar los tuyos cuando quieras.
              </p>
            </section>

            <section id="s3" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">04</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">Analítica</h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Usamos analítica anónima para entender qué funciona en el sitio. Los campos que
                escribes aparecen ocultos y respetamos la configuración Do Not Track de tu
                navegador.
              </p>
            </section>

            <section id="s4" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">05</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">Con quién compartimos</h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Solo con quienes nos ayudan a operar, y solo lo necesario.
              </p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-left text-[15px]">
                  <thead>
                    <tr className="text-xs uppercase tracking-[0.14em] text-[#5A6B7E]">
                      <th className="pb-3 pr-4 font-medium">Servicio</th>
                      <th className="pb-3 pr-4 font-medium">Para qué</th>
                      <th className="pb-3 font-medium">Dónde</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E0D6]">
                    <tr>
                      <td className="py-3.5 pr-4">Stripe</td>
                      <td className="py-3.5 pr-4">Pagos</td>
                      <td className="py-3.5">EE. UU.</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4">Supabase</td>
                      <td className="py-3.5 pr-4">Base de datos y cuentas</td>
                      <td className="py-3.5">EE. UU.</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4">Cloudflare · Vercel</td>
                      <td className="py-3.5 pr-4">Hosting y videos</td>
                      <td className="py-3.5">Global</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4">Resend · Google</td>
                      <td className="py-3.5 pr-4">Correo</td>
                      <td className="py-3.5">EE. UU.</td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-4">PostHog</td>
                      <td className="py-3.5 pr-4">Analítica anónima</td>
                      <td className="py-3.5">EE. UU.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s5" className="border-t border-[#E6E0D6] py-11">
              <p className="ma-cap text-[#B8893E]">06</p>
              <h2 className="ma-serif mt-2 text-[36px] leading-[1.1]">Tus derechos</h2>
              <p className="mt-3 max-w-[64ch] text-[17px] text-[#33384f]">
                Puedes ver, descargar, corregir o eliminar tus datos cuando quieras. Si vives en
                Colombia aplica la Ley 1581 de 2012; si vives en Estados Unidos, las leyes de tu
                estado.
              </p>
              <div className="mt-6 grid gap-3.5 md:grid-cols-3">
                <a
                  href="/api/account/export"
                  download="galene-datos.json"
                  className="ma-card p-5 no-underline transition hover:border-[#B8893E]"
                >
                  <p className="ma-serif text-[22px]">Descargar mis datos</p>
                  <p className="ma-meta mt-1.5">Un archivo con todo lo que tenemos de ti.</p>
                </a>
                <Link
                  href="/account#d"
                  className="ma-card p-5 no-underline transition hover:border-[#B8893E]"
                >
                  <p className="ma-serif text-[22px]">Corregir mis datos</p>
                  <p className="ma-meta mt-1.5">Desde Mi cuenta, en cualquier momento.</p>
                </Link>
                <Link
                  href="/account#p"
                  className="ma-card p-5 no-underline transition hover:border-[#B8893E]"
                >
                  <p className="ma-serif text-[22px] text-[#8a3a2a]">Eliminar mi cuenta</p>
                  <p className="ma-meta mt-1.5">Borramos tus datos; los recibos quedan anónimos.</p>
                </Link>
              </div>
            </section>

            <div className="ma-night mt-5 flex flex-wrap items-center justify-between gap-6 rounded-[26px] p-9">
              <div>
                <p className="ma-serif text-[30px]">¿Preguntas sobre tus datos?</p>
                <p className="mt-1.5 text-[15px] text-[#C9CFD6]">
                  privacidad@galenesleep.com · [razón social de la LLC y dirección]
                </p>
              </div>
              <a href="mailto:privacidad@galenesleep.com" className="ma-btn-night">
                Escríbenos
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
