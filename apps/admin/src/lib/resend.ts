import "server-only";

import {
  emailBlocksToPlainText,
  plainTextToEmailBlocks,
  renderGaleneBlocksToHtml,
  type EmailBlock,
  type EmailTemplateVars,
} from "./email-blocks";

function cleanHeader(raw: string): string {
  return raw.replace(/[\r\n]+/g, " ").trim();
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendGaleneEmail({
  to,
  subject,
  body,
  blocks,
  vars,
  preheader,
}: {
  to: string | string[];
  subject: string;
  body?: string;
  blocks?: EmailBlock[];
  vars?: EmailTemplateVars;
  preheader?: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, skipped: true };
  }

  const recipients = (Array.isArray(to) ? to : [to]).map(cleanHeader).filter(Boolean);
  if (recipients.length === 0) {
    return { sent: false, skipped: true };
  }

  const from = cleanHeader(
    process.env.RESEND_FROM_EMAIL?.trim() || "Galene <hola@galenerituals.com>"
  );
  const replyTo = process.env.RESEND_REPLY_TO?.trim()
    ? cleanHeader(process.env.RESEND_REPLY_TO)
    : undefined;
  const safeSubject = cleanHeader(subject);

  const resolvedBlocks =
    blocks && blocks.length > 0 ? blocks : plainTextToEmailBlocks(body ?? "");
  const plainText = body?.trim() || emailBlocksToPlainText(resolvedBlocks, vars ?? {});
  const html = renderGaleneBlocksToHtml({
    subject: safeSubject,
    blocks: resolvedBlocks,
    vars: vars ?? {},
    preheader,
  });

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: recipients,
        ...(replyTo ? { reply_to: replyTo } : {}),
        subject: safeSubject,
        text: plainText,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(
        JSON.stringify({
          event: "resend_send_failed",
          status: res.status,
          detail: errText.slice(0, 200),
        })
      );
      return { sent: false, error: `Resend respondió ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "resend_send_error",
        message: err instanceof Error ? err.message : "unknown",
      })
    );
    return { sent: false, error: "Error de red al enviar correo." };
  }
}
