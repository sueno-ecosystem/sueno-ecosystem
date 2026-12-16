import { z } from "zod";
import type { Json } from "@galene/shared";
import { getAdminSession } from "@/lib/auth";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import {
  EmailBlocksArraySchema,
  emailBlocksToPlainText,
  type EmailBlock,
} from "@/lib/email-blocks";
import { sendGaleneEmail } from "@/lib/resend";
import { jsonNoStore, readStrictJson } from "@/lib/store-products-api";

export interface NewsletterHistoryEntry {
  id: string;
  subject: string;
  audience: "waitlist" | "buyers" | "all";
  sentCount: number;
  sentAt: string;
  sentBy: string;
  blocks: EmailBlock[];
}

const NewsletterRequestSchema = z
  .object({
    action: z.enum(["send_test", "send", "save_draft"]),
    audience: z.enum(["waitlist", "buyers", "all"]).default("waitlist"),
    subject: z.string().trim().min(1).max(200),
    blocks: EmailBlocksArraySchema.min(1),
  })
  .strict();

function parseHistory(raw: unknown): NewsletterHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is NewsletterHistoryEntry =>
      Boolean(x) &&
      typeof x === "object" &&
      typeof (x as NewsletterHistoryEntry).id === "string" &&
      typeof (x as NewsletterHistoryEntry).subject === "string"
  );
}

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (session.status !== "ok" || (session.role !== "owner" && session.role !== "editor")) {
    return jsonNoStore({ error: "No autorizado." }, 403);
  }

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = NewsletterRequestSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Revisa el asunto y los bloques del newsletter." }, 400);
  }

  const { action, audience, subject, blocks } = parsed.data;
  const plainBody = emailBlocksToPlainText(blocks);
  const service = createServiceClient();

  if (action === "save_draft") {
    const { data: existing } = await service
      .from("app_settings")
      .select("value")
      .eq("key", "email_templates")
      .maybeSingle();

    const prevMap =
      existing?.value && typeof existing.value === "object" && !Array.isArray(existing.value)
        ? (existing.value as Record<string, unknown>)
        : {};

    const nextValue = {
      ...prevMap,
      waitlist: { subject, body: plainBody, blocks },
    };

    const { error } = await service.from("app_settings").upsert(
      {
        key: "email_templates",
        value: nextValue as unknown as NonNullable<Json>,
        updated_by: session.userId,
      },
      { onConflict: "key" }
    );

    if (error) return jsonNoStore({ error: "No se pudo guardar el borrador." }, 500);
    return jsonNoStore({ ok: true, saved: true }, 200);
  }

  if (action === "send_test") {
    if (!session.email) {
      return jsonNoStore({ error: "No se encontró el correo de tu sesión." }, 400);
    }
    const res = await sendGaleneEmail({
      to: session.email,
      subject: `[Prueba] ${subject}`,
      body: plainBody,
      blocks,
    });
    if (res.skipped) {
      return jsonNoStore({ ok: true, skipped: true, sentCount: 0 }, 200);
    }
    if (!res.sent) {
      return jsonNoStore({ error: res.error ?? "No se pudo enviar la prueba." }, 502);
    }
    return jsonNoStore({ ok: true, sentCount: 1, to: session.email }, 200);
  }

  // Send to selected audience (waitlist, buyers, or all)
  const livemode = getAdminStripeLivemode();
  const recipientSet = new Set<string>();

  if (audience === "waitlist" || audience === "all") {
    const { data: waitlistRows } = await service
      .from("waitlist")
      .select("email")
      .order("created_at", { ascending: false })
      .limit(500);
    for (const w of waitlistRows ?? []) {
      const clean = w.email?.trim().toLowerCase();
      if (clean) recipientSet.add(clean);
    }
  }

  if (audience === "buyers" || audience === "all") {
    const { data: orderRows } = await service
      .from("store_orders")
      .select("email")
      .eq("livemode", livemode)
      .eq("status", "paid")
      .order("created_at", { ascending: false })
      .limit(500);
    for (const o of orderRows ?? []) {
      const clean = o.email?.trim().toLowerCase();
      if (clean) recipientSet.add(clean);
    }
  }

  const recipients = Array.from(recipientSet);
  if (recipients.length === 0) {
    return jsonNoStore({ error: "No hay destinatarios en la audiencia seleccionada." }, 400);
  }

  let sentCount = 0;
  let skipped = false;
  for (const recipient of recipients) {
    const res = await sendGaleneEmail({
      to: recipient,
      subject,
      body: plainBody,
      blocks,
    });
    if (res.skipped) {
      skipped = true;
      break;
    }
    if (res.sent) sentCount += 1;
  }

  if (skipped) {
    return jsonNoStore({ ok: true, skipped: true, sentCount: 0 }, 200);
  }

  // Record in newsletter_history (latest 30 editions)
  const { data: histRow } = await service
    .from("app_settings")
    .select("value")
    .eq("key", "newsletter_history")
    .maybeSingle();

  const prevHistory = parseHistory(histRow?.value);
  const newEntry: NewsletterHistoryEntry = {
    id: crypto.randomUUID(),
    subject,
    audience,
    sentCount,
    sentAt: new Date().toISOString(),
    sentBy: session.email ?? "Equipo Galene",
    blocks,
  };
  const nextHistory = [newEntry, ...prevHistory].slice(0, 30);

  await service.from("app_settings").upsert(
    {
      key: "newsletter_history",
      value: nextHistory as unknown as NonNullable<Json>,
      updated_by: session.userId,
    },
    { onConflict: "key" }
  );

  await logAdminAudit({
    actor: session.userId,
    tableName: "app_settings",
    rowId: "newsletter_history",
    action: "SEND_NEWSLETTER",
    newData: { subject, audience, sentCount },
  });

  return jsonNoStore({ ok: true, sentCount, history: nextHistory }, 200);
}
