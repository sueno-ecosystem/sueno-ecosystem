/**
 * Helpers for sanitized mailto: templates (strips CR/LF from headers per docs/security.md §2.4).
 */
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

export function buildShippedTemplate({
  productName,
  variantTitle,
  carrier,
  trackingNumber,
}: {
  productName: string;
  variantTitle?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
}): { subject: string; body: string } {
  const item = variantTitle ? `${productName} (${variantTitle})` : productName;
  const trackingLines = [
    carrier?.trim() ? `Transportadora: ${carrier.trim()}` : null,
    trackingNumber?.trim() ? `Número de guía: ${trackingNumber.trim()}` : null,
  ].filter(Boolean);

  return {
    subject: `Tu pedido de Galene ya va en camino · ${productName}`,
    body: [
      "Hola,",
      "",
      `¡Buenas noticias! Tu pedido de ${item} ya fue despachado y va en camino.`,
      "",
      ...(trackingLines.length > 0 ? [...trackingLines, ""] : []),
      "Si tienes cualquier pregunta o necesitas ayuda con la entrega, responde a este correo y con gusto te acompañamos.",
      "",
      "Con calma,",
      "Equipo Galene",
    ].join("\n"),
  };
}

export function buildDeliveredTemplate({
  productName,
  variantTitle,
}: {
  productName: string;
  variantTitle?: string | null;
}): { subject: string; body: string } {
  const item = variantTitle ? `${productName} (${variantTitle})` : productName;
  return {
    subject: `Tu pedido de Galene fue entregado · ${productName}`,
    body: [
      "Hola,",
      "",
      `Confirmamos que tu pedido de ${item} fue entregado. Esperamos que acompañe tus noches con mucha calma.`,
      "",
      "Si necesitas recomendaciones de cuidado, un cambio o cualquier apoyo, responde directamente a este correo.",
      "",
      "Un abrazo,",
      "Equipo Galene",
    ].join("\n"),
  };
}

export function buildRestockTemplate({
  productName,
  variantTitle,
  productUrl,
}: {
  productName: string;
  variantTitle?: string | null;
  productUrl: string;
}): { subject: string; body: string } {
  const item = variantTitle ? `${productName} (${variantTitle})` : productName;
  return {
    subject: `¡Volvió a estar disponible! ${productName} · Galene`,
    body: [
      "Hola,",
      "",
      `Nos pediste avisarte cuando volviera a haber unidades de ${item}. ¡Ya está disponible nuevamente en la tienda!`,
      "",
      `Puedes verlo aquí: ${productUrl}`,
      "",
      "Con calma,",
      "Equipo Galene",
    ].join("\n"),
  };
}
