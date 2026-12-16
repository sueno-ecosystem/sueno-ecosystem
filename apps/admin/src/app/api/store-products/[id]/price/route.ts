import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/service";
import { getAdminStripe, getAdminStripeLivemode } from "@/lib/stripe";
import {
  AmountSchema,
  CurrencySchema,
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";
import { setVariantStripePrice } from "@/lib/store-variant-stripe";

const ChangePriceSchema = z
  .object({
    amount: AmountSchema,
    currency: CurrencySchema,
    interval: z.enum(["month", "year"]).nullable().optional(),
    variantId: UuidSchema.optional(),
  })
  .strict();

/**
 * Owner-only price change endpoint.
 * Prices live exclusively on variants (each active variant has its own active Stripe Price
 * on its own Stripe Product). When `variantId` is omitted, updates the base price for all
 * active variants that do not have a custom price (`has_custom_price = false`).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner"], { requireStripe: true });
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

  const { amount, currency, variantId } = parsed.data;
  const interval = parsed.data.interval ?? null;

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();
  const { data: product, error: prodErr } = await service
    .from("store_products")
    .select("id, name, description, type, status, livemode")
    .eq("id", productId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (prodErr) return jsonNoStore({ error: "Failed to load product." }, 500);
  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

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

  let variantQuery = service
    .from("store_product_variants")
    .select("*")
    .eq("product_id", productId)
    .eq("livemode", livemode);

  if (variantId) {
    variantQuery = variantQuery.eq("id", variantId);
  } else {
    variantQuery = variantQuery.eq("active", true).eq("has_custom_price", false);
  }

  const { data: targetVariants } = await variantQuery;
  if (!targetVariants || targetVariants.length === 0) {
    return jsonNoStore({ error: "No eligible variants found to update." }, 400);
  }

  try {
    const stripe = getAdminStripe();
    const updatedPrices = [];

    for (const v of targetVariants) {
      const pr = await setVariantStripePrice({
        stripe,
        service,
        actorId: auth.userId,
        product,
        variant: v,
        amount,
        currency,
        interval,
        markCustomPrice: variantId ? true : false,
      });
      updatedPrices.push(pr);
    }

    return jsonNoStore(
      { price: updatedPrices[0], prices: updatedPrices, updatedCount: updatedPrices.length },
      201
    );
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
