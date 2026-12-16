import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripe, getAdminStripeLivemode, stripeIdempotencyKey } from "@/lib/stripe";
import {
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const RefundSchema = z
  .object({
    reason: z.enum(["duplicate", "fraudulent", "requested_by_customer"]).optional(),
  })
  .strict();

/**
 * Owner-only refund endpoint for store_orders.
 * Issues a full Stripe refund with an idempotency key and logs to audit_log.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner"], { requireStripe: true });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "Invalid order ID" }, 400);
  const orderId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = RefundSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();
  const { data: order, error: fetchErr } = await service
    .from("store_orders")
    .select("*")
    .eq("id", orderId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (fetchErr) return jsonNoStore({ error: "Failed to load order." }, 500);
  if (!order) return jsonNoStore({ error: "Order not found." }, 404);
  if (order.status !== "paid") {
    return jsonNoStore({ error: `Order cannot be refunded (status: ${order.status}).` }, 400);
  }
  if (!order.stripe_payment_intent_id) {
    return jsonNoStore({ error: "Order has no Stripe payment intent." }, 400);
  }

  try {
    const stripe = getAdminStripe();
    const refund = await stripe.refunds.create(
      {
        payment_intent: order.stripe_payment_intent_id,
        reason: parsed.data.reason ?? "requested_by_customer",
        metadata: {
          galene_order_id: order.id,
          refunded_by_admin: auth.userId,
        },
      },
      { idempotencyKey: stripeIdempotencyKey("order-refund", [order.id]) }
    );

    const refundedAt = new Date().toISOString();
    const { data: updated, error: updErr } = await service
      .from("store_orders")
      .update({ status: "refunded", refunded_at: refundedAt })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updErr) throw updErr;

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_orders",
      rowId: order.id,
      action: "REFUND_STORE_ORDER",
      oldData: { status: order.status, refunded_at: order.refunded_at },
      newData: { status: "refunded", refunded_at: refundedAt, stripe_refund_id: refund.id },
    });

    return jsonNoStore({ order: updated, refundId: refund.id });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "store_order_refund_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to issue refund." }, 500);
  }
}
