import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getEmailTemplates } from "@/lib/settings";
import {
  buildDeliveredTemplate,
  buildReturnReceivedTemplate,
  buildShippedTemplate,
} from "@/lib/mailto";
import { sendGaleneEmail } from "@/lib/resend";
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
    return_status: z
      .enum(["none", "requested", "received_restocked", "received_damaged"])
      .optional(),
    return_reason: z.string().trim().max(500).nullable().optional(),
    send_email: z.boolean().optional(),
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
  if (patch.return_reason !== undefined) {
    dbPatch.return_reason = patch.return_reason || null;
  }
  if (patch.return_status !== undefined) {
    dbPatch.return_status = patch.return_status;
    if (
      (patch.return_status === "received_restocked" ||
        patch.return_status === "received_damaged") &&
      !existing.returned_at
    ) {
      dbPatch.returned_at = nowIso;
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

  // Handle physical return ledger movement (idempotent — only on transition into received_*)
  if (
    patch.return_status &&
    patch.return_status !== existing.return_status &&
    (patch.return_status === "received_restocked" ||
      patch.return_status === "received_damaged") &&
    existing.variant_id &&
    existing.product_id
  ) {
    const { data: variant } = await service
      .from("store_product_variants")
      .select("id, stock, sku")
      .eq("id", existing.variant_id)
      .maybeSingle();

    if (variant) {
      const restock = patch.return_status === "received_restocked";
      const nextStock = restock ? variant.stock + existing.quantity : variant.stock;

      if (restock) {
        await service
          .from("store_product_variants")
          .update({ stock: nextStock })
          .eq("id", variant.id);
      }

      await service.from("inventory_movements").insert({
        variant_id: variant.id,
        product_id: existing.product_id,
        order_id: existing.id,
        type: restock ? "return_restock" : "return_damaged",
        quantity_delta: restock ? existing.quantity : 0,
        stock_after: nextStock,
        reason:
          patch.return_reason?.trim() ||
          (restock
            ? "Devolución recibida en buen estado (reingresada)"
            : "Devolución recibida dañada (no reingresada)"),
        sku: variant.sku,
        actor_id: auth.userId,
        livemode,
      });
    }
  }

  // Optional automatic branded Galene email via Resend
  let emailSent = false;
  let emailSkipped = false;
  const shouldEmail = patch.send_email !== false;
  if (shouldEmail && updated.email) {
    const transitionedShipped =
      patch.fulfillment_status === "shipped" && existing.fulfillment_status !== "shipped";
    const transitionedDelivered =
      patch.fulfillment_status === "delivered" && existing.fulfillment_status !== "delivered";
    const transitionedReturn =
      (patch.return_status === "received_restocked" ||
        patch.return_status === "received_damaged") &&
      patch.return_status !== existing.return_status;

    if (transitionedShipped || transitionedDelivered || transitionedReturn) {
      const [{ data: prod }, templates] = await Promise.all([
        updated.product_id
          ? service.from("store_products").select("name").eq("id", updated.product_id).maybeSingle()
          : Promise.resolve({ data: null }),
        getEmailTemplates(),
      ]);
      const productName = prod?.name ?? "tu producto";
      const cleanVariant =
        updated.variant_title && updated.variant_title.trim().toLowerCase() !== "default"
          ? updated.variant_title
          : null;

      const emailVars = {
        producto: productName,
        variante: cleanVariant,
        cantidad: updated.quantity,
        referencia: `#${updated.id.slice(0, 8).toUpperCase()}`,
        transportadora: updated.carrier,
        guia: updated.tracking_number,
      };

      const tpl = transitionedReturn
        ? buildReturnReceivedTemplate(
            { productName, variantTitle: cleanVariant },
            templates.return_received
          )
        : transitionedDelivered
          ? buildDeliveredTemplate(
              { productName, variantTitle: cleanVariant },
              templates.delivered
            )
          : buildShippedTemplate(
              {
                productName,
                variantTitle: cleanVariant,
                carrier: updated.carrier,
                trackingNumber: updated.tracking_number,
              },
              templates.shipped
            );

      const mailRes = await sendGaleneEmail({
        to: updated.email,
        subject: tpl.subject,
        body: tpl.body,
        blocks: tpl.blocks,
        vars: emailVars,
      });
      emailSent = mailRes.sent;
      emailSkipped = Boolean(mailRes.skipped);
    }
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_orders",
    rowId: orderId,
    action: "UPDATE_ORDER_FULFILLMENT",
    oldData: existing,
    newData: updated,
  });

  return jsonNoStore({ order: updated, emailSent, emailSkipped }, 200);
}
