import "server-only";

import type Stripe from "stripe";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { stripeIdempotencyKey } from "@/lib/stripe";

type ProductMini = {
  id: string;
  name: string;
  description?: string | null;
  type: string;
  status: string;
  livemode: boolean;
};

type VariantRow = Database["public"]["Tables"]["store_product_variants"]["Row"];
type PriceRow = Database["public"]["Tables"]["store_product_prices"]["Row"];

export function stripeVariantDisplayName(productName: string, variant: Pick<VariantRow, "title" | "is_default">): string {
  if (variant.is_default || variant.title.trim().toLowerCase() === "default") {
    return productName.slice(0, 250);
  }
  return `${productName} — ${variant.title}`.slice(0, 250);
}

/**
 * Ensures a variant has its own dedicated Stripe Product ("<Product> — <Variant>").
 */
export async function ensureVariantStripeProduct(
  stripe: Stripe,
  service: ReturnType<typeof createServiceClient>,
  product: ProductMini,
  variant: VariantRow
): Promise<VariantRow> {
  const displayName = stripeVariantDisplayName(product.name, variant);
  const activeInStripe = product.status === "active" && variant.active;

  if (variant.stripe_product_id) {
    await stripe.products.update(
      variant.stripe_product_id,
      {
        name: displayName,
        active: activeInStripe,
        metadata: {
          galene_managed: "true",
          galene_product_id: product.id,
          galene_variant_id: variant.id,
        },
      },
      {
        idempotencyKey: stripeIdempotencyKey("var-prod-upd", [
          variant.stripe_product_id,
          displayName,
          activeInStripe,
        ]),
      }
    );
    return variant;
  }

  const created = await stripe.products.create(
    {
      name: displayName,
      description: product.description ?? undefined,
      active: activeInStripe,
      metadata: {
        galene_managed: "true",
        galene_product_id: product.id,
        galene_variant_id: variant.id,
      },
    },
    {
      idempotencyKey: stripeIdempotencyKey("var-prod-create", [variant.id, displayName]),
    }
  );

  const { data: updated, error } = await service
    .from("store_product_variants")
    .update({ stripe_product_id: created.id })
    .eq("id", variant.id)
    .select("*")
    .single();

  if (error || !updated) {
    throw error ?? new Error("Failed to save variant stripe_product_id");
  }
  return updated;
}

/**
 * Owner-only helper: creates a new active Stripe Price on the variant's Stripe Product,
 * marks it active in store_product_prices (variant_id set), and archives the old price.
 */
export async function setVariantStripePrice(params: {
  stripe: Stripe;
  service: ReturnType<typeof createServiceClient>;
  actorId: string;
  product: ProductMini;
  variant: VariantRow;
  amount: number;
  currency: "usd" | "cop";
  interval: "month" | "year" | null;
  markCustomPrice?: boolean;
}): Promise<PriceRow> {
  const { stripe, service, actorId, product, amount, currency, interval, markCustomPrice } = params;
  const variant = await ensureVariantStripeProduct(stripe, service, product, params.variant);
  if (!variant.stripe_product_id) {
    throw new Error("Variant is not linked to Stripe");
  }

  const { data: oldActive } = await service
    .from("store_product_prices")
    .select("*")
    .eq("variant_id", variant.id)
    .eq("currency", currency)
    .eq("active", true)
    .maybeSingle();

  if (oldActive && oldActive.amount === amount && oldActive.interval === interval) {
    return oldActive;
  }

  const changeNonce = Date.now();
  const newStripePrice = await stripe.prices.create(
    {
      product: variant.stripe_product_id,
      unit_amount: amount,
      currency,
      active: true,
      ...(interval ? { recurring: { interval } } : {}),
      metadata: {
        galene_managed: "true",
        galene_product_id: product.id,
        galene_variant_id: variant.id,
      },
    },
    {
      idempotencyKey: stripeIdempotencyKey("var-price-create", [
        variant.id,
        currency,
        amount,
        interval ?? "once",
        oldActive?.stripe_price_id ?? "initial",
        changeNonce,
      ]),
    }
  );

  if (oldActive) {
    const { error: deactErr } = await service
      .from("store_product_prices")
      .update({ active: false })
      .eq("id", oldActive.id);
    if (deactErr) throw deactErr;
  }

  const { data: newPriceRow, error: insertErr } = await service
    .from("store_product_prices")
    .insert({
      product_id: product.id,
      variant_id: variant.id,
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
    throw insertErr ?? new Error("Failed to insert new variant price");
  }

  if (markCustomPrice !== undefined) {
    await service
      .from("store_product_variants")
      .update({ has_custom_price: markCustomPrice })
      .eq("id", variant.id);
  }

  await stripe.products.update(
    variant.stripe_product_id,
    { default_price: newStripePrice.id },
    {
      idempotencyKey: stripeIdempotencyKey("var-def-price", [
        variant.stripe_product_id,
        newStripePrice.id,
      ]),
    }
  );

  if (oldActive) {
    await stripe.prices.update(
      oldActive.stripe_price_id,
      { active: false },
      {
        idempotencyKey: stripeIdempotencyKey("var-price-archive", [
          oldActive.stripe_price_id,
          newStripePrice.id,
        ]),
      }
    );
  }

  await logAdminAudit({
    actor: actorId,
    tableName: "store_product_prices",
    rowId: newPriceRow.id,
    action: oldActive ? "CHANGE_VARIANT_PRICE" : "CREATE_VARIANT_PRICE",
    oldData: oldActive ?? null,
    newData: newPriceRow,
  });

  return newPriceRow;
}
