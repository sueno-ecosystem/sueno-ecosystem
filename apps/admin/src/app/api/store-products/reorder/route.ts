import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import {
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const ReorderSchema = z
  .object({
    ids: z.array(UuidSchema).min(1).max(100),
  })
  .strict();

export async function POST(req: Request) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = ReorderSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();
  const { ids } = parsed.data;

  for (let i = 0; i < ids.length; i += 1) {
    const { error } = await service
      .from("store_products")
      .update({ sort: i, updated_by: auth.userId })
      .eq("id", ids[i])
      .eq("livemode", livemode);
    if (error) {
      return jsonNoStore({ error: "Failed to reorder products." }, 500);
    }
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_products",
    rowId: "reorder",
    action: "REORDER_STORE_PRODUCTS",
    newData: { ids },
  });

  return jsonNoStore({ ok: true });
}
