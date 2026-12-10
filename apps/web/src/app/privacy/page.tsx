import Link from "next/link";
import { connection } from "next/server";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { isStoreEnabled } from "@/lib/store";
import "../member-area.css";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Privacidad · Galene",
  description:
    "Lo que guardamos, lo que no, y lo que puedes hacer con tus datos en Galene.",
  alternates: { canonical: "/privacy" },
};

const TOC_ITEMS = [
  { id: "s0", num: "01", label: "Qué guardamos" },
  { id: "s1", num: "02", label: "Lo que no guardamos" },
  { id: "s2", num: "03", label: "Comentarios en la comunidad" },
  { id: "s3", num: "04", label: "Analítica" },
  { id: "s4", num: "05", label: "Con quién compartimos" },
  { id: "s5", num: "06", label: "Tus derechos" },
] as const;

const STORED_DATA_ROWS = [
  {
    data: "Tu correo y nombre (si nos lo das)",
    purpose: "Entrar y escribirte",
    retention: "Mientras tengas cuenta",
  },
  {
    data: "País e idioma",
    purpose: "Mostrarte precios y textos correctos",
    retention: "Mientras tengas cuenta",
  },
  {
    data: "Temas que te interesan",
    purpose: "Ordenar tu inicio (se guarda en tu dispositivo)",
    retention: "En tu dispositivo",
  },
  {
    data: "Pedidos y estado del pago",
    purpose: "Tus compras y tus recibos",
    retention: "Lo que exija la ley contable",
  },
] as const;

const PROVIDERS_ROWS = [
  { service: "Stripe", purpose: "Pagos", where: "EE. UU." },
  { service: "Supabase", purpose: "Base de datos y cuentas", where: "EE. UU." },
  {
    service: "Cloudflare · Vercel",
    purpose: "Hosting y videos",
    where: "Global",
  },
  { service: "Resend · Google", purpose: "Correo", where: "EE. UU." },
  { service: "PostHog", purpose: "Analítica anónima", where: "EE. UU." },
] as const;

export default async function PrivacyPage() {
  await connection();
  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);
  const isSignedIn = Boolean(member.userId);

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
                Borrador · pendiente de revisión legal
              </p>
              <h1 className="pg-serif pg-privacy-h1">
                Tu privacidad,
                <br />
                en corto.
              </h1>
              <p className="pg-privacy-lead">
                Lo que guardamos, lo que no, y lo que puedes hacer con tus
                datos. Actualizado el{" "}
                <span className="pg-ph-night">[fecha]</span>.
              </p>
            </div>

            <div className="pg-hide-sm">
              <div aria-hidden="true" className="jx pg-privacy-ring">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="pg-ring-img jx-ring"
                  alt=""
                  src="/brand/galene-ring.webp"
                />
                <div className="jx-ln jx-l" />
                <div className="jx-ln jx-r" />
                <div className="jx-head jx-hl" />
                <div className="jx-head jx-hr" />
                <div className="jx-flame jx-flame-l" />
                <div className="jx-flame jx-flame-r" />
              </div>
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
                Tu diario no sale de tu teléfono.
              </p>
              <p className="pg-privacy-pillar-body">
                Cifrado en tu dispositivo. Ni nosotras podemos leerlo.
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
                Guardamos lo mínimo.
              </p>
              <p className="pg-privacy-pillar-body">
                Tu correo, tu idioma y tus compras. Nada de salud ni de sueño.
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
                No vendemos tus datos.
              </p>
              <p className="pg-privacy-pillar-body">
                Nunca. Solo los usan quienes nos ayudan a operar.
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="pg-privacy-wrap">
        <div className="pg-privacy-split">
          <nav className="pg-hide-sm pg-privacy-toc" aria-label="Secciones">
            {TOC_ITEMS.map((item) => (
              <a key={item.id} href={`#${item.id}`}>
                <span className="pg-privacy-toc-num">{item.num}</span>
                {item.label}
              </a>
            ))}
          </nav>

          <div>
            <section id="s0" className="pg-privacy-sec">
              <p className="pg-privacy-num">01</p>
              <h2 className="pg-serif">Qué guardamos</h2>
              <p className="pg-privacy-sec-p">
                Solo lo necesario para que Galene funcione.
              </p>
              <div className="pg-privacy-table-wrap">
                <table className="pg-privacy-table">
                  <thead>
                    <tr>
                      <th>Dato</th>
                      <th>Para qué</th>
                      <th>Cuánto tiempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STORED_DATA_ROWS.map((row) => (
                      <tr key={row.data}>
                        <td>{row.data}</td>
                        <td>{row.purpose}</td>
                        <td>{row.retention}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s1" className="pg-privacy-sec">
              <p className="pg-privacy-num">02</p>
              <h2 className="pg-serif">Lo que no guardamos</h2>
              <p className="pg-privacy-sec-p">
                Tu Diario de las 4am vive solo en tu teléfono, cifrado. No lo
                enviamos a nuestros servidores y no podemos leerlo. Tampoco
                guardamos datos de sueño ni de salud. Los datos de tu tarjeta
                los guarda Stripe; nosotros nunca los vemos.
              </p>
            </section>

            <section id="s2" className="pg-privacy-sec">
              <p className="pg-privacy-num">03</p>
              <h2 className="pg-serif">Comentarios en la comunidad</h2>
              <p className="pg-privacy-sec-p">
                Lo que escribes en la comunidad lo ven otras miembros, solo con
                tu primer nombre. Los comentarios no aparecen en buscadores.
                Puedes borrar los tuyos cuando quieras.
              </p>
            </section>

            <section id="s3" className="pg-privacy-sec">
              <p className="pg-privacy-num">04</p>
              <h2 className="pg-serif">Analítica</h2>
              <p className="pg-privacy-sec-p">
                Usamos analítica anónima para entender qué funciona en el sitio.
                Los campos que escribes aparecen ocultos. Puedes rechazarla y
                nada cambia para ti.
              </p>
            </section>

            <section id="s4" className="pg-privacy-sec">
              <p className="pg-privacy-num">05</p>
              <h2 className="pg-serif">Con quién compartimos</h2>
              <p className="pg-privacy-sec-p">
                Solo con quienes nos ayudan a operar, y solo lo necesario.
              </p>
              <div className="pg-privacy-table-wrap">
                <table className="pg-privacy-table">
                  <thead>
                    <tr>
                      <th>Servicio</th>
                      <th>Para qué</th>
                      <th>Dónde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PROVIDERS_ROWS.map((row) => (
                      <tr key={row.service}>
                        <td>{row.service}</td>
                        <td>{row.purpose}</td>
                        <td>{row.where}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="s5" className="pg-privacy-sec">
              <p className="pg-privacy-num">06</p>
              <h2 className="pg-serif">Tus derechos</h2>
              <p className="pg-privacy-sec-p">
                Puedes ver, descargar, corregir o eliminar tus datos cuando
                quieras. Si vives en Colombia aplica la Ley 1581 de 2012; si
                vives en Estados Unidos, las leyes de tu estado.
              </p>

              <div className="pg-privacy-rights">
                <Link
                  className="pg-card pg-privacy-right-card"
                  href="/account#d"
                >
                  <p className="pg-serif pg-privacy-right-title">
                    Descargar mis datos
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    Un archivo con todo lo que tenemos de ti.
                  </p>
                </Link>

                <Link
                  className="pg-card pg-privacy-right-card"
                  href="/account#p"
                >
                  <p className="pg-serif pg-privacy-right-title">
                    Corregir mis datos
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    Desde Mi cuenta, en cualquier momento.
                  </p>
                </Link>

                <Link
                  className="pg-card pg-privacy-right-card"
                  href="/account#d"
                >
                  <p className="pg-serif pg-privacy-right-title pg-privacy-right-danger">
                    Eliminar mi cuenta
                  </p>
                  <p className="pg-fine pg-privacy-right-sub">
                    Borramos tus datos; los recibos quedan anónimos.
                  </p>
                </Link>
              </div>
            </section>

            <div className="pg-night pg-privacy-cta">
              <div>
                <p className="pg-serif pg-privacy-cta-title">
                  ¿Preguntas sobre tus datos?
                </p>
                <p className="pg-privacy-cta-sub">
                  privacy@galenerituals.com ·{" "}
                  <span className="pg-ph-night">
                    [razón social de la LLC y dirección]
                  </span>
                </p>
              </div>
              <a
                className="btn-night"
                href="mailto:privacy@galenerituals.com"
              >
                Escríbenos
              </a>
            </div>
          </div>
        </div>
      </main>

      <FooterV3 locale={locale} />
    </div>
  );
}
