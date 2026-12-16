import { z } from "zod";

/**
 * Email-safe structured blocks (single-column, table-based inline HTML).
 * Compatible with Gmail, Apple Mail, Outlook, and plain-text mailto: fallback.
 * Follows docs/security.md: strict Zod schemas, URL protocol allowlist, full HTML escaping.
 */

export const EmailBlockSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("heading"),
      text: z.string().max(240),
    })
    .strict(),
  z
    .object({
      type: z.literal("paragraph"),
      text: z.string().max(3000),
    })
    .strict(),
  z
    .object({
      type: z.literal("quote"),
      text: z.string().max(1000),
    })
    .strict(),
  z
    .object({
      type: z.literal("list"),
      items: z.array(z.string().max(400)).max(20),
    })
    .strict(),
  z
    .object({
      type: z.literal("image"),
      url: z.string().max(1000),
      alt: z.string().max(300),
      caption: z.string().max(300).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("button"),
      label: z.string().max(80),
      url: z.string().max(1000),
      style: z.enum(["midnight", "gold"]).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("divider"),
    })
    .strict(),
  z
    .object({
      type: z.literal("receipt"),
      title: z.string().max(120).optional(),
      showStripeButton: z.boolean().optional(),
    })
    .strict(),
]);

import { getSiteUrl } from "@/lib/site";

export type EmailBlock = z.infer<typeof EmailBlockSchema>;

export const EmailBlocksArraySchema = z.array(EmailBlockSchema).max(40);

export interface EmailTemplateVars {
  producto?: string | null;
  variante?: string | null;
  cantidad?: number | string | null;
  total?: string | null;
  referencia?: string | null;
  recibo_stripe?: string | null;
  transportadora?: string | null;
  guia?: string | null;
  enlace?: string | null;
}

export function escapeEmailHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Allow only http://, https://, or mailto: links (docs/security.md §3.3). */
export function sanitizeEmailUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "mailto:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function replaceEmailVars(str: string, vars: EmailTemplateVars): string {
  const cleanVariant =
    vars.variante && vars.variante.trim().toLowerCase() !== "default"
      ? vars.variante.trim()
      : "";
  const map: Record<string, string> = {
    producto: vars.producto?.trim() || "tu producto",
    variante: cleanVariant ? ` (${cleanVariant})` : "",
    cantidad: vars.cantidad != null ? String(vars.cantidad) : "1",
    total: vars.total?.trim() || "",
    referencia: vars.referencia?.trim() || "",
    recibo_stripe: vars.recibo_stripe?.trim() || "",
    transportadora: vars.transportadora?.trim() || "Por confirmar",
    guia: vars.guia?.trim() || "Por confirmar",
    enlace: vars.enlace?.trim() || `${getSiteUrl()}/tienda`,
  };

  return str.replace(
    /\{(producto|variante|cantidad|total|referencia|recibo_stripe|transportadora|guia|enlace)\}/g,
    (_, k: string) => map[k] ?? ""
  );
}

/** Convert legacy plain-text body into structured paragraph blocks. */
export function plainTextToEmailBlocks(body: string): EmailBlock[] {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) {
    return [{ type: "paragraph", text: "" }];
  }
  return paragraphs.map((text) => ({ type: "paragraph" as const, text }));
}

/** Generate clean plain-text representation for mailto: and Resend text fallback. */
export function emailBlocksToPlainText(
  blocks: EmailBlock[],
  vars: EmailTemplateVars = {}
): string {
  const parts: string[] = [];
  const cleanVariant =
    vars.variante && vars.variante.trim().toLowerCase() !== "default"
      ? vars.variante.trim()
      : "";

  for (const b of blocks) {
    switch (b.type) {
      case "heading": {
        const t = replaceEmailVars(b.text, vars).trim();
        if (t) parts.push(t.toUpperCase());
        break;
      }
      case "paragraph": {
        const t = replaceEmailVars(b.text, vars).trim();
        if (t) parts.push(t);
        break;
      }
      case "quote": {
        const t = replaceEmailVars(b.text, vars).trim();
        if (t) parts.push(`“${t}”`);
        break;
      }
      case "list": {
        const lines = b.items
          .map((i) => replaceEmailVars(i, vars).trim())
          .filter(Boolean)
          .map((i) => `• ${i}`);
        if (lines.length > 0) parts.push(lines.join("\n"));
        break;
      }
      case "image": {
        const cap = b.caption ? replaceEmailVars(b.caption, vars).trim() : "";
        if (cap) parts.push(cap);
        break;
      }
      case "button": {
        const label = replaceEmailVars(b.label, vars).trim();
        const url = replaceEmailVars(b.url, vars).trim();
        if (label && url) parts.push(`${label}: ${url}`);
        break;
      }
      case "divider": {
        parts.push("──────────────");
        break;
      }
      case "receipt": {
        const rows = [
          b.title?.trim() || "Resumen del pedido",
          `Producto: ${vars.producto?.trim() || "{producto}"}`,
          ...(cleanVariant ? [`Variante: ${cleanVariant}`] : []),
          ...(vars.cantidad != null ? [`Cantidad: ${vars.cantidad}`] : []),
          ...(vars.referencia?.trim() ? [`Referencia: ${vars.referencia.trim()}`] : []),
          `Total pagado: ${vars.total?.trim() || "{total}"}`,
        ];
        if (b.showStripeButton !== false && vars.recibo_stripe?.trim()) {
          rows.push(`Recibo oficial de Stripe: ${vars.recibo_stripe.trim()}`);
        }
        parts.push(rows.join("\n"));
        break;
      }
    }
  }

  return parts.join("\n\n");
}

/**
 * Render email-safe, table-based Galene HTML (Gmail / Apple Mail / Outlook compatible).
 */
export function renderGaleneBlocksToHtml({
  subject,
  blocks,
  vars = {},
  preheader,
}: {
  subject: string;
  blocks: EmailBlock[];
  vars?: EmailTemplateVars;
  preheader?: string;
}): string {
  const safeSubject = escapeEmailHtml(replaceEmailVars(subject, vars));
  const cleanVariant =
    vars.variante && vars.variante.trim().toLowerCase() !== "default"
      ? vars.variante.trim()
      : "";

  const renderedBlocks = blocks
    .map((block) => {
      switch (block.type) {
        case "heading": {
          const text = replaceEmailVars(block.text, vars).trim();
          if (!text) return "";
          return `<h2 style="margin:0 0 16px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:500;line-height:1.25;color:#1F2340;">${escapeEmailHtml(
            text
          )}</h2>`;
        }
        case "paragraph": {
          const text = replaceEmailVars(block.text, vars).trim();
          if (!text) return "";
          return `<p style="margin:0 0 16px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.7;color:#2B3050;">${escapeEmailHtml(
            text
          ).replace(/\n/g, "<br/>")}</p>`;
        }
        case "quote": {
          const text = replaceEmailVars(block.text, vars).trim();
          if (!text) return "";
          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
            <tr>
              <td style="border-left:3px solid #B8893E;background-color:#F4EFE6;padding:16px 20px;border-radius:0 10px 10px 0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:16px;line-height:1.6;color:#1F2340;">
                ${escapeEmailHtml(text).replace(/\n/g, "<br/>")}
              </td>
            </tr>
          </table>`;
        }
        case "list": {
          const items = block.items
            .map((item) => replaceEmailVars(item, vars).trim())
            .filter(Boolean);
          if (items.length === 0) return "";
          const lis = items
            .map(
              (item) =>
                `<li style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#2B3050;">${escapeEmailHtml(
                  item
                )}</li>`
            )
            .join("");
          return `<ul style="margin:0 0 18px 0;padding-left:22px;">${lis}</ul>`;
        }
        case "image": {
          const safeUrl = sanitizeEmailUrl(replaceEmailVars(block.url, vars));
          if (!safeUrl) return "";
          const alt = escapeEmailHtml(replaceEmailVars(block.alt || "", vars));
          const caption = block.caption
            ? escapeEmailHtml(replaceEmailVars(block.caption, vars).trim())
            : "";
          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
            <tr>
              <td align="center">
                <img src="${escapeEmailHtml(safeUrl)}" alt="${alt}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;border:1px solid #E6E0D6;" />
                ${
                  caption
                    ? `<p style="margin:8px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;color:#5A6B7E;">${caption}</p>`
                    : ""
                }
              </td>
            </tr>
          </table>`;
        }
        case "button": {
          const label = replaceEmailVars(block.label, vars).trim();
          const safeUrl = sanitizeEmailUrl(replaceEmailVars(block.url, vars));
          if (!label || !safeUrl) return "";
          const isGold = block.style === "gold";
          const bg = isGold ? "#B8893E" : "#161A31";
          const fg = isGold ? "#161A31" : "#F6F1E9";
          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;">
            <tr>
              <td align="center">
                <a href="${escapeEmailHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${bg};color:${fg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:600;text-decoration:none;padding:13px 28px;border-radius:999px;letter-spacing:0.02em;">
                  ${escapeEmailHtml(label)}
                </a>
              </td>
            </tr>
          </table>`;
        }
        case "divider": {
          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;">
            <tr>
              <td style="border-top:1px solid #E6D9C2;font-size:1px;line-height:1px;">&nbsp;</td>
            </tr>
          </table>`;
        }
        case "receipt": {
          const title = escapeEmailHtml(block.title?.trim() || "Resumen de tu compra");
          const productText = escapeEmailHtml(vars.producto?.trim() || "Producto Galene");
          const totalText = escapeEmailHtml(vars.total?.trim() || "—");
          const qtyText = escapeEmailHtml(vars.cantidad != null ? String(vars.cantidad) : "1");
          const refText = vars.referencia?.trim() ? escapeEmailHtml(vars.referencia.trim()) : "";
          const stripeUrl =
            block.showStripeButton !== false && vars.recibo_stripe
              ? sanitizeEmailUrl(vars.recibo_stripe)
              : null;

          const row = (label: string, val: string) => `
            <tr>
              <td style="padding:9px 0;border-bottom:1px solid #E6DFD3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;color:#5A6B7E;">${label}</td>
              <td align="right" style="padding:9px 0;border-bottom:1px solid #E6DFD3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;font-weight:600;color:#1F2340;">${val}</td>
            </tr>`;

          return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;background-color:#FFFFFF;border:1px solid #E6D9C2;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="background-color:#F4EFE6;padding:14px 20px;border-bottom:1px solid #E6D9C2;">
                <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:#8A6528;">${title}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 20px 18px 20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${row("Producto", productText)}
                  ${cleanVariant ? row("Variante", escapeEmailHtml(cleanVariant)) : ""}
                  ${row("Cantidad", qtyText)}
                  ${refText ? row("Referencia", refText) : ""}
                  <tr>
                    <td style="padding:14px 0 4px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;font-weight:600;color:#1F2340;">Total pagado</td>
                    <td align="right" style="padding:14px 0 4px 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:600;color:#1F2340;">${totalText}</td>
                  </tr>
                </table>
                ${
                  stripeUrl
                    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;">
                        <tr>
                          <td align="center">
                            <a href="${escapeEmailHtml(stripeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;border:1px solid #D8C5A0;background-color:#FBF8F3;color:#1F2340;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:600;text-decoration:none;padding:10px 20px;border-radius:999px;">
                              Ver recibo oficial de Stripe ↗
                            </a>
                          </td>
                        </tr>
                      </table>`
                    : ""
                }
              </td>
            </tr>
          </table>`;
        }
      }
    })
    .filter(Boolean)
    .join("");

  const preheaderHtml = preheader?.trim()
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeEmailHtml(
        replaceEmailVars(preheader, vars)
      )}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4EFE6;-webkit-font-smoothing:antialiased;">
  ${preheaderHtml}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4EFE6;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background-color:#FBF8F3;border:1px solid #E6E0D6;border-radius:16px;overflow:hidden;">
          <tr>
            <td align="center" style="background-color:#161A31;padding:24px 28px;">
              <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;font-weight:600;letter-spacing:0.32em;color:#E9CD92;">GALENE</div>
              <div style="margin-top:6px;font-family:Georgia,'Times New Roman',serif;font-size:12px;color:#C9CFD6;letter-spacing:0.06em;">La casa del descanso femenino</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 28px 24px 28px;">
              ${renderedBlocks}
            </td>
          </tr>
          <tr>
            <td align="center" style="border-top:1px solid #E6E0D6;background-color:#F4EFE6;padding:18px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;line-height:1.6;color:#5A6B7E;">
              Galene · Noches en calma. Días enteros.<br/>
              <a href="${getSiteUrl()}" style="color:#8A6528;text-decoration:none;font-weight:600;">galenesleep.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
