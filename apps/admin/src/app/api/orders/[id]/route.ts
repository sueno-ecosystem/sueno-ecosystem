import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import {
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const UpdateOrderFulfillmentSchema = z
  .object({
    fulfillment_status: z.enum(["unfulfilled", "shipped", "delivered"]).optional(),
    carrier: z.string().trim().max(120).nullable().optional(),
    tracking_number: z.string().trim().max(160).nullable().optional(),
    internal_notes: z.string().trim().max(2000).nullable().optional(),
    needs_manual_review: z.boolean().optional(),
  })
  .strict();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) {
    return jsonNoStore({ error: "ID de pedido inválido." }, 400);
  }
  const orderId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = UpdateOrderFulfillmentSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Datos de envío inválidos." }, 400);
  }

  const service = createServiceClient();
  const livemode = getAdminStripeLivemode();

  const { data: existing, error: fetchErr } = await service
    .from("store_orders")
    .select("*")
    .eq("id", orderId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (fetchErr) {
    return jsonNoStore({ error: "No se pudo cargar el pedido." }, 500);
  }
  if (!existing) {
    return jsonNoStore({ error: "Pedido no encontrado." }, 404);
  }

  const nowIso = new Date().toISOString();
  const patch = parsed.data;
  const dbPatch: Database["public"]["Tables"]["store_orders"]["Update"] = {};

  if (patch.carrier !== undefined) dbPatch.carrier = patch.carrier || null;
  if (patch.tracking_number !== undefined) dbPatch.tracking_number = patch.tracking_number || null;
  if (patch.internal_notes !== undefined) dbPatch.internal_notes = patch.internal_notes || null;
  if (patch.needs_manual_review !== undefined) {
    dbPatch.needs_manual_review = patch.needs_manual_review;
  }
  if (patch.fulfillment_status !== undefined) {
    dbPatch.fulfillment_status = patch.fulfillment_status;
    if (patch.fulfillment_status === "shipped" && !existing.shipped_at) {
      dbPatch.shipped_at = nowIso;
    }
    if (patch.fulfillment_status === "delivered") {
      if (!existing.shipped_at) dbPatch.shipped_at = nowIso;
      if (!existing.delivered_at) dbPatch.delivered_at = nowIso;
    }
  }

  const { data: updated, error: updateErr } = await service
    .from("store_orders")
    .update(dbPatch)
    .eq("id", orderId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return jsonNoStore({ error: "No se pudo actualizar el pedido." }, 500);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_orders",
    rowId: orderId,
    action: "UPDATE_ORDER_FULFILLMENT",
    oldData: existing,
    newData: updated,
  });

  return jsonNoStore({ order: updated }, 200);
}
