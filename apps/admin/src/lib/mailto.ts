/**
 * Helpers for customizable, sanitized mailto: templates
 * (strips CR/LF from headers per docs/security.md §2.4).
 */
export type EmailTemplateKey = "shipped" | "delivered" | "restock" | "waitlist";

export interface EmailTemplate {
  subject: string;
  body: string;
}

export type EmailTemplatesMap = Record<EmailTemplateKey, EmailTemplate>;

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplatesMap = {
  shipped: {
    subject: "Tu pedido de Galene ya va en camino · {producto}",
    body: [
      "Hola,",
      "",
      "¡Buenas noticias! Tu pedido de {producto}{variante} ya fue despachado y va en camino.",
      "",
      "Transportadora: {transportadora}",
      "Número de guía: {guia}",
      "",
      "Si tienes cualquier pregunta o necesitas ayuda con la entrega, responde a este correo y con gusto te acompañamos.",
      "",
      "Con calma,",
      "Equipo Galene",
    ].join("\n"),
  },
  delivered: {
    subject: "Tu pedido de Galene fue entregado · {producto}",
    body: [
      "Hola,",
      "",
      "Confirmamos que tu pedido de {producto}{variante} fue entregado. Esperamos que acompañe tus noches con mucha calma.",
      "",
      "Si necesitas recomendaciones de cuidado, un cambio o cualquier apoyo, responde directamente a este correo.",
      "",
      "Un abrazo,",
      "Equipo Galene",
    ].join("\n"),
  },
  restock: {
    subject: "¡Volvió a estar disponible! {producto} · Galene",
    body: [
      "Hola,",
      "",
      "Nos pediste avisarte cuando volviera a haber unidades de {producto}{variante}. ¡Ya está disponible nuevamente en la tienda!",
      "",
      "Puedes verlo aquí: {enlace}",
      "",
      "Con calma,",
      "Equipo Galene",
    ].join("\n"),
  },
  waitlist: {
    subject: "Novedades de Galene · Diario de las 4am",
    body: [
      "Hola,",
      "",
      "Gracias por sumarte a la lista de espera de Galene. Queremos contarte que…",
      "",
      "Con calma,",
      "Equipo Galene",
    ].join("\n"),
  },
};

export function mergeEmailTemplates(raw: unknown): EmailTemplatesMap {
  const out: EmailTemplatesMap = {
    shipped: { ...DEFAULT_EMAIL_TEMPLATES.shipped },
    delivered: { ...DEFAULT_EMAIL_TEMPLATES.delivered },
    restock: { ...DEFAULT_EMAIL_TEMPLATES.restock },
    waitlist: { ...DEFAULT_EMAIL_TEMPLATES.waitlist },
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const obj = raw as Record<string, unknown>;
  for (const key of ["shipped", "delivered", "restock", "waitlist"] as const) {
    const entry = obj[key];
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const e = entry as Record<string, unknown>;
      if (typeof e.subject === "string" && e.subject.trim()) {
        out[key].subject = e.subject;
      }
      if (typeof e.body === "string" && e.body.trim()) {
        out[key].body = e.body;
      }
    }
  }
  return out;
}

export function renderEmailTemplate(
  tpl: EmailTemplate,
  vars: {
    producto?: string | null;
    variante?: string | null;
    transportadora?: string | null;
    guia?: string | null;
    enlace?: string | null;
  }
): EmailTemplate {
  const map: Record<string, string> = {
    producto: vars.producto?.trim() || "tu producto",
    variante: vars.variante?.trim() ? ` (${vars.variante.trim()})` : "",
    transportadora: vars.transportadora?.trim() || "Por confirmar",
    guia: vars.guia?.trim() || "Por confirmar",
    enlace: vars.enlace?.trim() || "https://galenerituals.com/tienda",
  };

  const replaceVars = (str: string) =>
    str.replace(/\{(producto|variante|transportadora|guia|enlace)\}/g, (_, k: string) => map[k] ?? "");

  return {
    subject: replaceVars(tpl.subject),
    body: replaceVars(tpl.body),
  };
}

function cleanHeader(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export function buildMailtoHref({
  to = "",
  bcc = [],
  subject,
  body,
}: {
  to?: string;
  bcc?: string[];
  subject: string;
  body: string;
}): string {
  const safeTo = cleanHeader(to);
  const safeBcc = bcc.map(cleanHeader).filter(Boolean);
  const params: string[] = [];
  if (safeBcc.length > 0) params.push(`bcc=${encodeURIComponent(safeBcc.join(","))}`);
  params.push(`subject=${encodeURIComponent(cleanHeader(subject))}`);
  params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${encodeURIComponent(safeTo)}?${params.join("&")}`;
}

export function buildShippedTemplate(
  args: {
    productName: string;
    variantTitle?: string | null;
    carrier?: string | null;
    trackingNumber?: string | null;
  },
  custom?: EmailTemplate
): EmailTemplate {
  return renderEmailTemplate(custom ?? DEFAULT_EMAIL_TEMPLATES.shipped, {
    producto: args.productName,
    variante: args.variantTitle,
    transportadora: args.carrier,
    guia: args.trackingNumber,
  });
}

export function buildDeliveredTemplate(
  args: { productName: string; variantTitle?: string | null },
  custom?: EmailTemplate
): EmailTemplate {
  return renderEmailTemplate(custom ?? DEFAULT_EMAIL_TEMPLATES.delivered, {
    producto: args.productName,
    variante: args.variantTitle,
  });
}

export function buildRestockTemplate(
  args: { productName: string; variantTitle?: string | null; productUrl: string },
  custom?: EmailTemplate
): EmailTemplate {
  return renderEmailTemplate(custom ?? DEFAULT_EMAIL_TEMPLATES.restock, {
    producto: args.productName,
    variante: args.variantTitle,
    enlace: args.productUrl,
  });
}
