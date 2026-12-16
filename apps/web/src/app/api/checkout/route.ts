import Stripe from "stripe";
import { z } from "zod";
import { captureServerEvent } from "@/lib/posthog-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/site";
import { cleanUtm } from "@/lib/utm";
import {
  createPublicSupabase,
  getWebStripeLivemode,
} from "@/lib/store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const UtmSchema = z
  .object({
    utm_source: z.string().max(100).optional(),
    utm_medium: z.string().max(100).optional(),
    utm_campaign: z.string().max(100).optional(),
    utm_content: z.string().max(100).optional(),
  })
  .strict();

const CheckoutSchema = z
  .object({
    variantId: z.string().uuid(),
    productId: z.string().uuid().optional(),
    currency: z.enum(["usd", "cop"]).optional(),
    quantity: z.number().int().min(1).max(20).optional(),
    utm: UtmSchema.optional(),
    distinct_id: z.string().min(1).max(128).optional(),
  })
  .strict();

/**
 * Server-side Stripe Checkout session creation by store_product_variants.id.
 * Price, currency, type, and stock are always resolved from Supabase on the server,
 * filtered by the configured Stripe key livemode. Checkout always uses the variant's
 * own active Stripe Price (never a product-level price).
 */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`checkout:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return Response.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) {
    return Response.json(
      { error: "Checkout isn't set up yet." },
      { status: 503, headers: NO_STORE }
    );
  }

  const supabase = createPublicSupabase();
  if (!supabase || !isSupabaseConfigured()) {
    return Response.json(
      { error: "Store catalog not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const authSupabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await authSupabase.auth.getUser();

  if (authErr || !user) {
    return Response.json(
      { error: "Inicia sesión para continuar con tu compra.", loginRequired: true },
      { status: 401, headers: NO_STORE }
    );
  }

  const cl = req.headers.get("content-length");
  if (cl && Number(cl) > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Payload too large." },
      { status: 413, headers: NO_STORE }
    );
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json(
      { error: "Payload too large." },
      { status: 413, headers: NO_STORE }
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = CheckoutSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: NO_STORE }
    );
  }

  const {
    variantId,
    productId: requestedProductId,
    currency: requestedCurrency,
    distinct_id: distinctId,
  } = parsed.data;
  const quantity = parsed.data.quantity ?? 1;

  const utm = cleanUtm(parsed.data.utm);
  const livemode = getWebStripeLivemode();

  const { data: variant, error: varErr } = await supabase
    .from("store_product_variants")
    .select("id, product_id, title, stock, track_inventory, allow_backorder, active")
    .eq("id", variantId)
    .eq("active", true)
    .eq("livemode", livemode)
    .maybeSingle();

  if (varErr) {
    return Response.json(
      { error: "Failed to load variant." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!variant || (requestedProductId && variant.product_id !== requestedProductId)) {
    return Response.json(
      { error: "Product variant not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const { data: product, error: prodErr } = await supabase
    .from("store_products")
    .select("id, slug, type, status, requires_shipping")
    .eq("id", variant.product_id)
    .eq("status", "active")
    .eq("livemode", livemode)
    .maybeSingle();

  if (prodErr) {
    return Response.json(
      { error: "Failed to load product." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!product) {
    return Response.json(
      { error: "Product not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  // Reject out-of-stock physical variants BEFORE creating a Stripe session
  // (unless inventory is untracked or backorders are enabled).
  if (
    product.type === "physical" &&
    variant.track_inventory &&
    !variant.allow_backorder &&
    variant.stock < quantity
  ) {
    return Response.json(
      {
        error:
          variant.stock <= 0
            ? "Esta opción está agotada por ahora."
            : `Solo quedan ${variant.stock} disponibles.`,
      },
      { status: 409, headers: NO_STORE }
    );
  }

  // Always resolve prices strictly by variant_id (never parent product).
  let priceQuery = supabase
    .from("store_product_prices")
    .select("id, stripe_price_id, amount, currency, interval")
    .eq("variant_id", variant.id)
    .eq("active", true)
    .eq("livemode", livemode);

  if (requestedCurrency) {
    priceQuery = priceQuery.eq("currency", requestedCurrency);
  }

  const { data: prices, error: priceErr } = await priceQuery.limit(5);
  if (priceErr) {
    return Response.json(
      { error: "Failed to load product price." },
      { status: 500, headers: NO_STORE }
    );
  }

  const selectedPrice =
    (requestedCurrency
      ? prices?.find((p) => p.currency === requestedCurrency)
      : prices?.find((p) => p.currency === "usd") ?? prices?.[0]) ?? null;

  if (!selectedPrice) {
    return Response.json(
      {
        error: requestedCurrency
          ? `No active price available in ${requestedCurrency.toUpperCase()}.`
          : "No active price available for this product.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  if (product.type === "subscription" && !selectedPrice.interval) {
    return Response.json(
      { error: "Invalid subscription price configuration." },
      { status: 400, headers: NO_STORE }
    );
  }

  const origin = getSiteUrl(new URL(req.url).origin);
  const mode = product.type === "subscription" ? "subscription" : "payment";

  try {
    const stripe = new Stripe(secret);
    const session = await stripe.checkout.sessions.create({
      mode,
      client_reference_id: user.id,
      ...(user.email ? { customer_email: user.email } : {}),
      line_items: [{ price: selectedPrice.stripe_price_id, quantity }],
      ...(mode === "payment" ? { customer_creation: "always" } : {}),
      ...(product.requires_shipping
        ? {
            shipping_address_collection: {
              allowed_countries: ["CO", "US", "CA", "MX", "ES", "GB"],
            },
          }
        : {}),
      success_url: `${origin}/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/tienda/${product.slug}?canceled=1`,
      metadata: {
        kind: "store",
        product_id: product.id,
        variant_id: variant.id,
        ...utm,
        ...(distinctId ? { ph_distinct_id: distinctId } : {}),
      },
    });

    await captureServerEvent(distinctId, "checkout_session_created", {
      product_id: product.id,
      variant_id: variant.id,
      amount: selectedPrice.amount * quantity,
      currency: selectedPrice.currency,
      quantity,
      ...utm,
    });

    return Response.json({ url: session.url }, { headers: NO_STORE });
  } catch {
    console.error(JSON.stringify({ event: "checkout_error" }));
    return Response.json(
      { error: "Couldn't start checkout. Try again." },
      { status: 500, headers: NO_STORE }
    );
  }
}
