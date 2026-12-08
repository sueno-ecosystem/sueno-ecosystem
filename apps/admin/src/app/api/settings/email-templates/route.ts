import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import {
  EmailBlocksArraySchema,
  emailBlocksToPlainText,
  plainTextToEmailBlocks,
} from "@/lib/email-blocks";
import {
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const SingleTemplateSchema = z
  .object({
    subject: z.string().trim().min(1).max(200),
    body: z.string().trim().max(6000).optional(),
    blocks: EmailBlocksArraySchema.optional(),
  })
  .strict();

const SenderSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    replyTo: z
      .string()
      .trim()
      .max(160)
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Correo inválido"),
  })
  .strict();

const EmailTemplatesSchema = z
  .object({
    receipt: SingleTemplateSchema,
    shipped: SingleTemplateSchema,
    delivered: SingleTemplateSchema,
    return_received: SingleTemplateSchema,
    restock: SingleTemplateSchema,
    waitlist: SingleTemplateSchema,
    sender: SenderSchema.optional(),
  })
  .strict();

export async function PUT(req: Request) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = EmailTemplatesSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore(
      { error: "Revisa que el remitente y cada plantilla tengan datos válidos." },
      400
    );
  }

  const normalize = (t: z.infer<typeof SingleTemplateSchema>) => {
    const blocks =
      t.blocks && t.blocks.length > 0 ? t.blocks : plainTextToEmailBlocks(t.body ?? "");
    const body = emailBlocksToPlainText(blocks) || t.body || "";
    return { subject: t.subject, body, blocks };
  };

  const cleanSender = parsed.data.sender
    ? {
        name: parsed.data.sender.name.replace(/[\r\n<>"]+/g, "").trim(),
        replyTo: parsed.data.sender.replyTo.replace(/[\r\n]+/g, "").trim(),
      }
    : undefined;

  const normalized = {
    receipt: normalize(parsed.data.receipt),
    shipped: normalize(parsed.data.shipped),
    delivered: normalize(parsed.data.delivered),
    return_received: normalize(parsed.data.return_received),
    restock: normalize(parsed.data.restock),
    waitlist: normalize(parsed.data.waitlist),
    ...(cleanSender ? { sender: cleanSender } : {}),
  };

  const service = createServiceClient();
  const { data: existing } = await service
    .from("app_settings")
    .select("value")
    .eq("key", "email_templates")
    .maybeSingle();

  const { error } = await service.from("app_settings").upsert(
    {
      key: "email_templates",
      value: normalized,
      updated_by: auth.userId,
    },
    { onConflict: "key" }
  );

  if (error) {
    return jsonNoStore({ error: "No se pudieron guardar las plantillas." }, 500);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "app_settings",
    rowId: "email_templates",
    action: "UPDATE_EMAIL_TEMPLATES",
    oldData: existing?.value ?? null,
    newData: normalized,
  });

  return jsonNoStore(
    {
      templates: {
        receipt: normalized.receipt,
        shipped: normalized.shipped,
        delivered: normalized.delivered,
        return_received: normalized.return_received,
        restock: normalized.restock,
        waitlist: normalized.waitlist,
      },
      sender: cleanSender ?? { name: "Galene", replyTo: "" },
    },
    200
  );
}
