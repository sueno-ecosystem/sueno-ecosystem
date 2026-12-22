import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { RingIntro } from "@/components/shared/RingIntro";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { isStoreEnabled } from "@/lib/store";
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
    path: "/privacy",
    pageTitle: isEn ? "Privacy" : "Privacidad",
    description: isEn
      ? "What we store, what never leaves your phone, and your rights at Galene."
      : "Lo que guardamos, lo que no, y lo que puedes hacer con tus datos en Galene.",
  });
}

const TOC_ITEMS = [
  { id: "s0", num: "01", labelEs: "Qué guardamos", labelEn: "What we store" },
  { id: "s1", num: "02", labelEs: "Lo que no guardamos", labelEn: "What we never store" },
  {
    id: "s2",
    num: "03",
    labelEs: "Comentarios en la comunidad",
    labelEn: "Community comments",
  },
  { id: "s3", num: "04", labelEs: "Analítica", labelEn: "Analytics" },
  { id: "s4", num: "05", labelEs: "Con quién compartimos", labelEn: "Who we share with" },
  { id: "s5", num: "06", labelEs: "Tus derechos", labelEn: "Your rights" },
] as const;

const STORED_DATA_ROWS = [
  {
    dataEs: "Tu correo y nombre (si nos lo das)",
    dataEn: "Your email and name (if provided)",
    purposeEs: "Entrar y escribirte",
    purposeEn: "Signing in and emailing you",
    retentionEs: "Mientras tengas cuenta",
    retentionEn: "While your account is active",
  },
  {
    dataEs: "País e idioma",
    dataEn: "Country and language",
    purposeEs: "Mostrarte precios y textos correctos",
    purposeEn: "Showing the right currency and language",
    retentionEs: "Mientras tengas cuenta",
    retentionEn: "While your account is active",
  },
  {
    dataEs: "Temas que te interesan",
    dataEn: "Topics you follow",
    purposeEs: "Ordenar tu inicio (se guarda en tu dispositivo)",
    purposeEn: "Organizing your home (stored on your device)",
    retentionEs: "En tu dispositivo",
    retentionEn: "On your device",
  },
  {
    dataEs: "Pedidos y estado del pago",
    dataEn: "Orders and payment status",
    purposeEs: "Tus compras y tus recibos",
    purposeEn: "Your purchases and receipts",
    retentionEs: "Lo que exija la ley contable",
    retentionEn: "As required by accounting law",
  },
] as const;

const PROVIDERS_ROWS = [
  {
    service: "Stripe",
    purposeEs: "Pagos",
    purposeEn: "Payments",
    whereEs: "EE. UU.",
    whereEn: "US",
  },
  {
    service: "Supabase",
    purposeEs: "Base de datos y cuentas",
    purposeEn: "Database and accounts",
    whereEs: "EE. UU.",
    whereEn: "US",
  },
  {
    service: "Cloudflare · Vercel",
    purposeEs: "Hosting y videos",
    purposeEn: "Hosting and video",
    whereEs: "Global",
    whereEn: "Global",
  },
  {
    service: "Resend · Google",
    purposeEs: "Correo",
    purposeEn: "Email",
    whereEs: "EE. UU.",
    whereEn: "US",
  },
  {
    service: "PostHog",
    purposeEs: "Analítica anónima",
    purposeEn: "Anonymous analytics",
    whereEs: "EE. UU.",
    whereEn: "US",
  },
] as const;

export default async function PrivacyPage() {
  await connection();
  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);
  const isSignedIn = Boolean(member.userId);
  const isEn = locale === "en";

  return (
    <div className="pg">
      {isSignedIn && (
        <MemberHeader
          active="none"
          firstName={member.firstName}
          avatarUrl={member.avatarUrl}
          storeEnabled={isStoreEnabled()}
          isSignedIn
          locale={locale}
        />
      )}
      <div className="pg-night pg-privacy-hero">
        {!isSignedIn && <PageHeaderV3 locale={locale} theme="night" />}

        <div className="pg-privacy-hero-inner">
          <div className="pg-privacy-hero-grid">
            <div>
              <p className="pg-chip pg-privacy-chip">
                {isEn
                  ? "Draft · pending legal review"
                  : "Borrador · pendiente de revisión legal"}
              </p>
              <h1 className="pg-serif pg-privacy-h1">
                {isEn ? (
                  <>
                    Your privacy,
                    <br />
                    in short.
                  </>
                ) : (
                  <>
                    Tu privacidad,
                    <br />
                    en corto.
                  </>
                )}
              </h1>
              <p className="pg-privacy-lead">
                {isEn ? (
                  <>
                    What we store, what we do not, and what you can do with your
                    data. Updated on <span className="pg-ph-night">[date]</span>.
                  </>
                ) : (
                  <>
                    Lo que guardamos, lo que no, y lo que puedes hacer con tus
                    datos. Actualizado el{" "}
                    <span className="pg-ph-night">[fecha]</span>.
                  </>
                )}
              </p>
            </div>

            <div className="pg-hide-sm">
              <RingIntro maxWidth={420} priority className="pg-privacy-ring" />
            </div>
          </div>

          <div className="pg-privacy-pillars">
            <div className="pg-privacy-pillar">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <rect
                  x="7"
                  y="2.5"
                  width="12"
                  height="21"
                  rx="3"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                />
                <path
                  d="M11 19.5h4"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <p className="pg-serif pg-privacy-pillar-title">
                {isEn
                  ? "Your journal never leaves your phone."
                  : "Tu diario no sale de tu teléfono."}
              </p>
              <p className="pg-privacy-pillar-body">
                {isEn
                  ? "Encrypted on your device. Not even we can read it."
                  : "Cifrado en tu dispositivo. Ni nosotras podemos leerlo."}
              </p>
            </div>

            <div className="pg-privacy-pillar">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <circle
                  cx="13"
                  cy="13"
                  r="10"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                />
                <path
                  d="M8.5 13h9"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <p className="pg-serif pg-privacy-pillar-title">
                {isEn ? "We store the minimum." : "Guardamos lo mínimo."}
              </p>
              <p className="pg-privacy-pillar-body">
                {isEn
                  ? "Your email, language, and orders. Never health or sleep data."
                  : "Tu correo, tu idioma y tus compras. Nada de salud ni de sueño."}
              </p>
            </div>

            <div className="pg-privacy-pillar">
              <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
                <rect
                  x="4"
                  y="11"
                  width="18"
                  height="12"
                  rx="3"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                />
                <path
                  d="M8 11V8a5 5 0 0 1 10 0v3"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.5"
                />
              </svg>
              <p className="pg-serif pg-privacy-pillar-title">
                {isEn ? "We never sell your data." : "No vendemos tus datos."}
              </p>
              <p className="pg-privacy-pillar-body">
                {isEn
                  ? "Never. Only trusted infrastructure partners process what is needed to operate."
                  : "Nunca. Solo los usan quienes nos ayudan a operar."}
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="pg-privacy-wrap">
        <div className="pg-privacy-split">
          <nav
            className="pg-hide-sm pg-privacy-toc"
            aria-label={isEn ? "Sections" : "Secciones"}
          >
            {TOC_ITEMS.map((item) => (
              <a key={item.id} href={`#${item.id}`}>
                <span className="pg-privacy-toc-num">{item.num}</span>
                {isEn ? item.labelEn : item.labelEs}
              </a>
            ))}
          </nav>

          <div>
            <section id="s0" className="pg-privacy-sec">
              <p className="pg-privacy-num">01</p>
              <h2 className="pg-serif">
                {isEn ? "What we store" : "Qué guardamos"}
              </h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "Only what is needed for Galene to work."
                  : "Solo lo necesario para que Galene funcione."}
              </p>
              <div className="pg-privacy-table-wrap">
                <table className="pg-privacy-table">
                  <thead>
                    <tr>
                      <th>{isEn ? "Data" : "Dato"}</th>
                      <th>{isEn ? "Purpose" : "Para qué"}</th>
                      <th>{isEn ? "Retention" : "Cuánto tiempo"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STORED_DATA_ROWS.map((row) => (
                      <tr key={row.dataEs}>
                        <td>{isEn ? row.dataEn : row.dataEs}</td>
                        <td>{isEn ? row.purposeEn : row.purposeEs}</td>
                        <td>{isEn ? row.retentionEn : row.retentionEs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s1" className="pg-privacy-sec">
              <p className="pg-privacy-num">02</p>
              <h2 className="pg-serif">
                {isEn ? "What we never store" : "Lo que no guardamos"}
              </h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "Your 4am Journal lives only on your phone, encrypted. We never send it to our servers and cannot read it. We also never store sleep or health data. Card details are stored by Stripe; we never see them."
                  : "Tu Diario de las 4am vive solo en tu teléfono, cifrado. No lo enviamos a nuestros servidores y no podemos leerlo. Tampoco guardamos datos de sueño ni de salud. Los datos de tu tarjeta los guarda Stripe; nosotros nunca los vemos."}
              </p>
            </section>

            <section id="s2" className="pg-privacy-sec">
              <p className="pg-privacy-num">03</p>
              <h2 className="pg-serif">
                {isEn ? "Community comments" : "Comentarios en la comunidad"}
              </h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "What you write in the community is visible to other members with only your first name. Comments are not indexed by search engines. You can delete yours anytime."
                  : "Lo que escribes en la comunidad lo ven otras miembros, solo con tu primer nombre. Los comentarios no aparecen en buscadores. Puedes borrar los tuyos cuando quieras."}
              </p>
            </section>

            <section id="s3" className="pg-privacy-sec">
              <p className="pg-privacy-num">04</p>
              <h2 className="pg-serif">{isEn ? "Analytics" : "Analítica"}</h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "We use anonymous analytics to understand what works on the site. Any text fields you type into are masked. You can opt out and nothing changes for you."
                  : "Usamos analítica anónima para entender qué funciona en el sitio. Los campos que escribes aparecen ocultos. Puedes rechazarla y nada cambia para ti."}
              </p>
            </section>

            <section id="s4" className="pg-privacy-sec">
              <p className="pg-privacy-num">05</p>
              <h2 className="pg-serif">
                {isEn ? "Who we share with" : "Con quién compartimos"}
              </h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "Only with service providers who help us operate, and only what is strictly necessary."
                  : "Solo con quienes nos ayudan a operar, y solo lo necesario."}
              </p>
              <div className="pg-privacy-table-wrap">
                <table className="pg-privacy-table">
                  <thead>
                    <tr>
                      <th>{isEn ? "Service" : "Servicio"}</th>
                      <th>{isEn ? "Purpose" : "Para qué"}</th>
                      <th>{isEn ? "Location" : "Dónde"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PROVIDERS_ROWS.map((row) => (
                      <tr key={row.service}>
                        <td>{row.service}</td>
                        <td>{isEn ? row.purposeEn : row.purposeEs}</td>
                        <td>{isEn ? row.whereEn : row.whereEs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s5" className="pg-privacy-sec">
              <p className="pg-privacy-num">06</p>
              <h2 className="pg-serif">
                {isEn ? "Your rights" : "Tus derechos"}
              </h2>
              <p className="pg-privacy-sec-p">
                {isEn
                  ? "You can view, download, update, or delete your data anytime. If you live in Colombia, Law 1581 of 2012 applies; if you live in the United States, your state privacy laws apply."
                  : "Puedes ver, descargar, corregir o eliminar tus datos cuando quieras. Si vives en Colombia aplica la Ley 1581 de 2012; si vives en Estados Unidos, las leyes de tu estado."}
              </p>

              <div className="pg-privacy-rights">
                <Link
                  className="pg-card pg-privacy-right-card"
                  href={localizePath("/account#p", locale)}
                >
                  <p className="pg-serif pg-privacy-right-title">
                    {isEn ? "Download my data" : "Descargar mis datos"}
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    {isEn
                      ? "A single file with everything we have for you."
                      : "Un archivo con todo lo que tenemos de ti."}
                  </p>
                </Link>

                <Link
                  className="pg-card pg-privacy-right-card"
                  href={localizePath("/account#d", locale)}
                >
                  <p className="pg-serif pg-privacy-right-title">
                    {isEn ? "Update my details" : "Corregir mis datos"}
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    {isEn
                      ? "From My account, at any time."
                      : "Desde Mi cuenta, en cualquier momento."}
                  </p>
                </Link>

                <Link
                  className="pg-card pg-privacy-right-card"
                  href={localizePath("/account#p", locale)}
                >
                  <p className="pg-serif pg-privacy-right-title pg-privacy-right-danger">
                    {isEn ? "Delete my account" : "Eliminar mi cuenta"}
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    {isEn
                      ? "We delete your data; receipts remain anonymized."
                      : "Borramos tus datos; los recibos quedan anónimos."}
                  </p>
                </Link>
              </div>
            </section>

            <div className="pg-night pg-privacy-cta">
              <div>
                <p className="pg-serif pg-privacy-cta-title">
                  {isEn ? "Questions about your data?" : "¿Preguntas sobre tus datos?"}
                </p>
                <p className="pg-privacy-cta-sub">
                  soporte@galenesleep.com ·{" "}
                  <span className="pg-ph-night">
                    {isEn
                      ? "[LLC legal name and address]"
                      : "[razón social de la LLC y dirección]"}
                  </span>
                </p>
              </div>
              <a
                className="btn-night"
                href="mailto:soporte@galenesleep.com"
              >
                {isEn ? "Write to us" : "Escríbenos"}
              </a>
            </div>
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
