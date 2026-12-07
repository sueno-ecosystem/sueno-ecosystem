import "server-only";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanHeader(raw: string): string {
  return raw.replace(/[\r\n]+/g, " ").trim();
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function renderGaleneEmailHtml(subject: string, plainBody: string): string {
  const paragraphs = plainBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#2B3050;">${escapeHtml(
          p
        ).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px;background-color:#F4EFE6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#FBF8F3;border:1px solid #E6E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#161A31;padding:20px 28px;text-align:center;">
      <span style="font-size:12px;font-weight:600;letter-spacing:0.28em;color:#E9CD92;">GALENE</span>
    </div>
    <div style="padding:28px 28px 20px 28px;">
      ${paragraphs}
    </div>
    <div style="border-top:1px solid #E6E0D6;padding:16px 28px;text-align:center;font-size:11px;color:#5A6B7E;">
      Galene · Noches en calma · <a href="https://galenerituals.com" style="color:#B8893E;text-decoration:none;">galenerituals.com</a>
    </div>
  </div>
</body>
</html>`;
}

export async function sendGaleneEmail({
  to,
  subject,
  body,
}: {
  to: string | string[];
  subject: string;
  body: string;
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
        text: body,
        html: renderGaleneEmailHtml(safeSubject, body),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(
        JSON.stringify({ event: "resend_send_failed", status: res.status, detail: errText.slice(0, 200) })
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
