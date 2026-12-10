import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";
import { FooterV3 } from "@/components/v3/FooterV3";
import "../pages.css";

export const metadata = {
  title: "Privacidad · Galene",
  alternates: { canonical: "/privacy" },
};

const PRIVACY_SECTIONS = [
  {
    id: "s0",
    title: "Qué guardamos",
    body: "Tu correo, tu país, tu idioma y si quieres recibir nuestros correos. Si compras, Stripe guarda los datos de pago; nosotros solo vemos el estado del pago y los últimos 4 dígitos.",
  },
  {
    id: "s1",
    title: "Lo que no guardamos",
    body: "Tu Diario de las 4am. Vive solo en tu teléfono; no lo enviamos a nuestros servidores y no podemos leerlo. Tampoco guardamos datos de sueño ni de salud.",
  },
  {
    id: "s2",
    title: "Analítica",
    body: "Usamos analítica y grabaciones anónimas de sesión para mejorar el sitio. Los campos que escribes aparecen ocultos en esas grabaciones. Puedes rechazar la analítica.",
  },
  {
    id: "s3",
    title: "Con quién compartimos",
    body: "Solo con quienes nos ayudan a operar: pagos (Stripe), correo (Resend), base de datos (Supabase), analítica (PostHog) y hosting (Vercel, Cloudflare). No vendemos tus datos.",
  },
  {
    id: "s4",
    title: "Tus derechos",
    body: "Puedes ver, descargar, corregir o eliminar tus datos desde Mi cuenta, o escribiéndonos. Si vives en Colombia, aplica la Ley 1581 de 2012; si vives en Estados Unidos, las leyes de tu estado.",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="pg">
      <PageHeaderV3 />
      <main className="pg-privacy-wrap">
        <p className="pg-chip pg-privacy-chip">
          Borrador · pendiente de revisión legal
        </p>
        <h1 className="pg-serif pg-privacy-h1">Privacidad</h1>
        <p className="pg-privacy-lead">
          En corto: guardamos lo mínimo, tu diario nunca sale de tu teléfono y no
          vendemos tus datos. Actualizado el <span className="pg-ph">[fecha]</span>.
        </p>

        <div className="pg-privacy-split">
          <nav className="pg-hide-sm pg-privacy-toc" aria-label="Secciones">
            {PRIVACY_SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.title}
              </a>
            ))}
            <a href="#s5">Contacto</a>
          </nav>

          <div>
            {PRIVACY_SECTIONS.map((s) => (
              <section key={s.id} id={s.id} className="pg-privacy-sec">
                <h2 className="pg-serif">{s.title}</h2>
                <p>{s.body}</p>
              </section>
            ))}

            <section id="s5" className="pg-privacy-sec">
              <h2 className="pg-serif">Contacto</h2>
              <p>
                <a href="mailto:soporte@galenerituals.com">
                  soporte@galenerituals.com
                </a>{" "}
                · <span className="pg-ph">[razón social de la LLC y dirección]</span>
              </p>
            </section>
          </div>
        </div>
      </main>
      <FooterV3 />
    </div>
  );
}
