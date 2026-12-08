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

const EmailTemplatesSchema = z
  .object({
    receipt: SingleTemplateSchema,
    shipped: SingleTemplateSchema,
    delivered: SingleTemplateSchema,
    return_received: SingleTemplateSchema,
    restock: SingleTemplateSchema,
    waitlist: SingleTemplateSchema,
  })
  .strict();

export async function PUT(req: Request) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = EmailTemplatesSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Revisa que cada plantilla tenga asunto y contenido válido." }, 400);
  }

  // Normalize so every saved template always has both structured blocks and plain-text body
  const normalize = (t: z.infer<typeof SingleTemplateSchema>) => {
    const blocks =
      t.blocks && t.blocks.length > 0 ? t.blocks : plainTextToEmailBlocks(t.body ?? "");
    const body = emailBlocksToPlainText(blocks) || t.body || "";
    return { subject: t.subject, body, blocks };
  };

  const normalized = {
    receipt: normalize(parsed.data.receipt),
    shipped: normalize(parsed.data.shipped),
    delivered: normalize(parsed.data.delivered),
    return_received: normalize(parsed.data.return_received),
    restock: normalize(parsed.data.restock),
    waitlist: normalize(parsed.data.waitlist),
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

  return jsonNoStore({ templates: normalized }, 200);
}
