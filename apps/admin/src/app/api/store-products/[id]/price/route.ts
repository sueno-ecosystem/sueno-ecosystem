import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripe, getAdminStripeLivemode, stripeIdempotencyKey } from "@/lib/stripe";
import {
  AmountSchema,
  CurrencySchema,
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const ChangePriceSchema = z
  .object({
    amount: AmountSchema,
    currency: CurrencySchema,
    interval: z.enum(["month", "year"]).nullable().optional(),
  })
  .strict();

/**
 * Owner-only price change endpoint.
 * Never edits amounts in place and never deletes in Stripe:
 * creates a new Stripe Price, marks it active, and archives the old Stripe Price.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner"]);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) {
    return jsonNoStore({ error: "Invalid product ID" }, 400);
  }
  const productId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = ChangePriceSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Invalid request body" }, 400);
  }

  const { amount, currency } = parsed.data;
  const interval = parsed.data.interval ?? null;

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();
  const { data: product, error: prodErr } = await service
    .from("store_products")
    .select("id, name, type, stripe_product_id")
    .eq("id", productId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (prodErr) {
    return jsonNoStore({ error: "Failed to load product." }, 500);
  }
  if (!product) {
    return jsonNoStore({ error: "Product not found." }, 404);
  }
  if (!product.stripe_product_id) {
    return jsonNoStore({ error: "Product is not linked to Stripe." }, 400);
  }

  // Enforce subscription interval invariant in code.
  if (product.type === "subscription" && !interval) {
    return jsonNoStore(
      { error: "Subscription products must specify a billing interval (month or year)." },
      400
    );
  }
  if (product.type !== "subscription" && interval !== null) {
    return jsonNoStore(
      { error: "One-time products cannot specify a billing interval." },
      400
    );
  }

  const { data: oldActive } = await service
    .from("store_product_prices")
    .select("*")
    .eq("product_id", productId)
    .eq("currency", currency)
    .eq("active", true)
    .maybeSingle();

  if (oldActive && oldActive.amount === amount && oldActive.interval === interval) {
    return jsonNoStore({ error: "Active price already has this amount and interval." }, 400);
  }

  try {
    const stripe = getAdminStripe();
    const changeNonce = Date.now();

    // 1. Create the new Stripe Price (never mutate amounts in place).
    const newStripePrice = await stripe.prices.create(
      {
        product: product.stripe_product_id,
        unit_amount: amount,
        currency,
        active: true,
        ...(interval ? { recurring: { interval } } : {}),
        metadata: {
          galene_managed: "true",
          galene_product_id: product.id,
        },
      },
      {
        idempotencyKey: stripeIdempotencyKey("price-create", [
          product.id,
          currency,
          amount,
          interval ?? "once",
          oldActive?.stripe_price_id ?? "initial",
          changeNonce,
        ]),
      }
    );

    // 2. Deactivate old active row in Supabase first (satisfies partial unique index).
    if (oldActive) {
      const { error: deactErr } = await service
        .from("store_product_prices")
        .update({ active: false })
        .eq("id", oldActive.id);
      if (deactErr) throw deactErr;
    }

    // 3. Insert new active price row in Supabase.
    const { data: newPriceRow, error: insertErr } = await service
      .from("store_product_prices")
      .insert({
        product_id: product.id,
        stripe_price_id: newStripePrice.id,
        amount,
        currency,
        interval,
        active: true,
        livemode: Boolean(newStripePrice.livemode),
      })
      .select("*")
      .single();

    if (insertErr || !newPriceRow) {
      throw insertErr ?? new Error("Failed to insert new price");
    }

    // 4. Update Stripe Product default_price, then archive the old Stripe Price.
    await stripe.products.update(
      product.stripe_product_id,
      { default_price: newStripePrice.id },
      {
        idempotencyKey: stripeIdempotencyKey("prod-def-price", [
          product.stripe_product_id,
          newStripePrice.id,
        ]),
      }
    );

    if (oldActive) {
      await stripe.prices.update(
        oldActive.stripe_price_id,
        { active: false },
        {
          idempotencyKey: stripeIdempotencyKey("price-archive", [
            oldActive.stripe_price_id,
            newStripePrice.id,
          ]),
        }
      );
    }

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_product_prices",
      rowId: newPriceRow.id,
      action: oldActive ? "CHANGE_STORE_PRICE" : "CREATE_STORE_PRICE",
      oldData: oldActive ?? null,
      newData: newPriceRow,
    });

    return jsonNoStore({ price: newPriceRow, archivedPriceId: oldActive?.id ?? null }, 201);
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "store_product_price_change_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to update price." }, 500);
  }
}
