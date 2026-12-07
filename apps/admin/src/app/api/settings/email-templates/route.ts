import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import {
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const SingleTemplateSchema = z
  .object({
    subject: z.string().trim().min(1).max(200),
    body: z.string().trim().min(1).max(4000),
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
    return jsonNoStore({ error: "Revisa que cada plantilla tenga asunto y mensaje." }, 400);
  }

  const service = createServiceClient();
  const { data: existing } = await service
    .from("app_settings")
    .select("value")
    .eq("key", "email_templates")
    .maybeSingle();

  const { error } = await service.from("app_settings").upsert(
    {
      key: "email_templates",
      value: parsed.data,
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
    newData: parsed.data,
  });

  return jsonNoStore({ templates: parsed.data }, 200);
}
