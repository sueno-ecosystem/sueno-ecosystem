import {
  EmailBlocksArraySchema,
  emailBlocksToPlainText,
  plainTextToEmailBlocks,
  replaceEmailVars,
  type EmailBlock,
  type EmailTemplateVars,
} from "./email-blocks";

/**
 * Helpers for customizable, sanitized mailto: & Resend email templates
 * (strips CR/LF from headers per docs/security.md §2.4).
 */
export type EmailTemplateKey =
  | "receipt"
  | "shipped"
  | "delivered"
  | "return_received"
  | "restock"
  | "waitlist";

export interface EmailTemplate {
  subject: string;
  body: string;
  blocks: EmailBlock[];
}

export interface EmailSenderConfig {
  name: string;
  replyTo: string;
}

export const DEFAULT_EMAIL_SENDER: EmailSenderConfig = {
  name: "Galene",
  replyTo: "",
};

export function extractEmailSender(raw: unknown): EmailSenderConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_EMAIL_SENDER };
  }
  const sender = (raw as Record<string, unknown>).sender;
  if (!sender || typeof sender !== "object" || Array.isArray(sender)) {
    return { ...DEFAULT_EMAIL_SENDER };
  }
  const s = sender as Record<string, unknown>;
  const name =
    typeof s.name === "string" && s.name.trim()
      ? s.name.replace(/[\r\n<>"]+/g, "").trim().slice(0, 80)
      : DEFAULT_EMAIL_SENDER.name;
  const replyTo =
    typeof s.replyTo === "string" && s.replyTo.trim()
      ? s.replyTo.replace(/[\r\n]+/g, "").trim().slice(0, 160)
      : "";
  return { name, replyTo };
}

export type EmailTemplatesMap = Record<EmailTemplateKey, EmailTemplate>;

function makeTemplate(subject: string, blocks: EmailBlock[]): EmailTemplate {
  return {
    subject,
    blocks,
    body: emailBlocksToPlainText(blocks),
  };
}

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplatesMap = {
  receipt: makeTemplate("Confirmación de tu pedido en Galene · {producto}", [
    { type: "heading", text: "Gracias por tu compra" },
    {
      type: "paragraph",
      text: "Recibimos tu pedido y ya lo estamos preparando con cuidado. Apenas salga de nuestro taller, te enviaremos un correo con la transportadora y el número de guía.",
    },
    {
      type: "receipt",
      title: "Resumen de tu compra",
      showStripeButton: true,
    },
    {
      type: "quote",
      text: "Si necesitas ajustar tu dirección de entrega o tienes alguna pregunta, responde directamente a este correo.",
    },
    {
      type: "paragraph",
      text: "Con calma,\nEquipo Galene",
    },
  ]),
  shipped: makeTemplate("Tu pedido de Galene ya va en camino · {producto}", [
    { type: "heading", text: "Tu pedido ya salió hacia ti" },
    {
      type: "paragraph",
      text: "Tu pedido de {producto}{variante} fue despachado y ya está en camino.",
    },
    {
      type: "list",
      items: ["Transportadora: {transportadora}", "Número de guía: {guia}"],
    },
    {
      type: "paragraph",
      text: "Si necesitas ayuda con el seguimiento o la entrega, responde a este correo y te acompañamos.",
    },
    {
      type: "paragraph",
      text: "Con calma,\nEquipo Galene",
    },
  ]),
  delivered: makeTemplate("Tu pedido de Galene fue entregado · {producto}", [
    { type: "heading", text: "Tu pedido llegó a destino" },
    {
      type: "paragraph",
      text: "Confirmamos la entrega de {producto}{variante}. Esperamos que acompañe tus noches con calma.",
    },
    {
      type: "quote",
      text: "Si necesitas recomendaciones de cuidado, un cambio o cualquier apoyo, responde directamente a este correo.",
    },
    {
      type: "paragraph",
      text: "Con calma,\nEquipo Galene",
    },
  ]),
  return_received: makeTemplate("Recibimos tu devolución · {producto} · Galene", [
    { type: "heading", text: "Confirmación de devolución" },
    {
      type: "paragraph",
      text: "Te confirmamos que recibimos la devolución de {producto}{variante} en nuestro taller.",
    },
    {
      type: "paragraph",
      text: "Si corresponde reembolso o cambio, ya lo estamos gestionando y te avisaremos apenas quede reflejado.",
    },
    {
      type: "paragraph",
      text: "Gracias por confiar en Galene.\nEquipo Galene",
    },
  ]),
  restock: makeTemplate("Volvió a estar disponible · {producto} · Galene", [
    { type: "heading", text: "{producto} volvió a la tienda" },
    {
      type: "paragraph",
      text: "Nos pediste avisarte cuando volviera a haber unidades de {producto}{variante}. Ya está disponible nuevamente en nuestra tienda.",
    },
    {
      type: "button",
      label: "Ver en la tienda",
      url: "{enlace}",
      style: "midnight",
    },
    {
      type: "paragraph",
      text: "Con calma,\nEquipo Galene",
    },
  ]),
  waitlist: makeTemplate("Diario de las 4am · Novedades de Galene", [
    { type: "heading", text: "Una nota desde Galene" },
    {
      type: "paragraph",
      text: "Gracias por acompañarnos en la lista de espera de Galene. Queremos compartirte lo que viene en las próximas semanas.",
    },
    {
      type: "quote",
      text: "Noches en calma. Días enteros.",
    },
    {
      type: "button",
      label: "Explorar Galene",
      url: "https://galenerituals.com",
      style: "midnight",
    },
    {
      type: "paragraph",
      text: "Con calma,\nEquipo Galene",
    },
  ]),
};

const ALL_KEYS: EmailTemplateKey[] = [
  "receipt",
  "shipped",
  "delivered",
  "return_received",
  "restock",
  "waitlist",
];

export function mergeEmailTemplates(raw: unknown): EmailTemplatesMap {
  const out: EmailTemplatesMap = {
    receipt: { ...DEFAULT_EMAIL_TEMPLATES.receipt, blocks: [...DEFAULT_EMAIL_TEMPLATES.receipt.blocks] },
    shipped: { ...DEFAULT_EMAIL_TEMPLATES.shipped, blocks: [...DEFAULT_EMAIL_TEMPLATES.shipped.blocks] },
    delivered: { ...DEFAULT_EMAIL_TEMPLATES.delivered, blocks: [...DEFAULT_EMAIL_TEMPLATES.delivered.blocks] },
    return_received: {
      ...DEFAULT_EMAIL_TEMPLATES.return_received,
      blocks: [...DEFAULT_EMAIL_TEMPLATES.return_received.blocks],
    },
    restock: { ...DEFAULT_EMAIL_TEMPLATES.restock, blocks: [...DEFAULT_EMAIL_TEMPLATES.restock.blocks] },
    waitlist: { ...DEFAULT_EMAIL_TEMPLATES.waitlist, blocks: [...DEFAULT_EMAIL_TEMPLATES.waitlist.blocks] },
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const obj = raw as Record<string, unknown>;
  for (const key of ALL_KEYS) {
    const entry = obj[key];
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const e = entry as Record<string, unknown>;
      if (typeof e.subject === "string" && e.subject.trim()) {
        out[key].subject = e.subject;
      }
      const parsedBlocks = EmailBlocksArraySchema.safeParse(e.blocks);
      if (parsedBlocks.success && parsedBlocks.data.length > 0) {
        out[key].blocks = parsedBlocks.data;
        out[key].body = emailBlocksToPlainText(parsedBlocks.data);
      } else if (typeof e.body === "string" && e.body.trim()) {
        out[key].body = e.body;
        out[key].blocks = plainTextToEmailBlocks(e.body);
      }
    }
  }
  return out;
}

export function renderEmailTemplate(
  tpl: EmailTemplate,
  vars: EmailTemplateVars
): EmailTemplate {
  const blocks = tpl.blocks?.length ? tpl.blocks : plainTextToEmailBlocks(tpl.body);
  return {
    subject: replaceEmailVars(tpl.subject, vars),
    blocks,
    body: emailBlocksToPlainText(blocks, vars),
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

export function buildReturnReceivedTemplate(
  args: { productName: string; variantTitle?: string | null },
  custom?: EmailTemplate
): EmailTemplate {
  return renderEmailTemplate(custom ?? DEFAULT_EMAIL_TEMPLATES.return_received, {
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
