import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import {
  getAdminStripe,
  getAdminStripeLivemode,
  isAdminStripeConfigured,
  stripeIdempotencyKey,
} from "@/lib/stripe";
import {
  AmountSchema,
  CurrencySchema,
  R2ProductKeySchema,
  SlugSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
  syncStripeProductImages,
} from "@/lib/store-products-api";

const CharacteristicItemSchema = z
  .object({
    label: z.string().trim().min(1).max(120),
    value: z.string().trim().min(1).max(400),
  })
  .strict();

const CreateStoreProductSchema = z
  .object({
    slug: SlugSchema,
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).nullable().optional(),
    type: z.enum(["access", "physical", "subscription"]),
    status: z.enum(["draft", "active"]).optional(),
    seo_title: z.string().trim().max(160).nullable().optional(),
    seo_description: z.string().trim().max(320).nullable().optional(),
    measurements: z.string().trim().max(2000).nullable().optional(),
    characteristics: z.array(CharacteristicItemSchema).max(30).optional(),
    shipping_returns_policy: z.string().trim().max(4000).nullable().optional(),
    care_instructions: z.string().trim().max(4000).nullable().optional(),
    why_we_made_it: z.string().trim().max(2000).nullable().optional(),
    access_months: z.number().int().min(1).max(120).nullable().optional(),
    requires_shipping: z.boolean().optional(),
    stock: z.number().int().min(0).max(1_000_000).nullable().optional(),
    weight_grams: z.number().int().min(0).max(1_000_000).nullable().optional(),
    images: z
      .array(
        z
          .object({
            r2_key: R2ProductKeySchema,
            alt: z.string().trim().max(200).optional(),
          })
          .strict()
      )
      .max(20)
      .optional(),
    initial_price: z
      .object({
        amount: AmountSchema,
        currency: CurrencySchema,
        interval: z.enum(["month", "year"]).nullable().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export async function POST(req: Request) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = CreateStoreProductSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Invalid request body" }, 400);
  }

  const input = parsed.data;

  // Subscriptions are disabled in admin until subscriptions table + renewal/cancel events are added.
  if (input.type === "subscription") {
    return jsonNoStore(
      { error: "Subscription products are coming soon and cannot be created yet." },
      400
    );
  }

  if (input.initial_price) {
    if (auth.role !== "owner") {
      return jsonNoStore({ error: "Only owners can set product prices." }, 403);
    }
    if (input.initial_price.interval) {
      return jsonNoStore(
        { error: "One-time products cannot have a billing interval." },
        400
      );
    }
  }

  const service = createServiceClient();

  const livemode = getAdminStripeLivemode();

  const { data: maxSortRow } = await service
    .from("store_products")
    .select("sort")
    .eq("livemode", livemode)
    .order("sort", { ascending: false })
    .limit(1)
    .maybeSingle();

  const targetStatus = input.status ?? "draft";
  const stripeReady = isAdminStripeConfigured();

  if (!stripeReady && (targetStatus === "active" || input.initial_price)) {
    return jsonNoStore(
      {
        error:
          "Conecta la clave de Stripe para agregar precios o publicar este producto. Puedes guardarlo como borrador mientras tanto.",
      },
      503
    );
  }

  if (targetStatus === "active" && !input.initial_price) {
    return jsonNoStore(
      { error: "Agrega un precio antes de publicar este producto en la tienda." },
      400
    );
  }

  const nextSort = (maxSortRow?.sort ?? -1) + 1;
  const requiresShipping =
    input.type === "physical" ? (input.requires_shipping ?? true) : false;

  const { data: created, error: insertErr } = await service
    .from("store_products")
    .insert({
      slug: input.slug,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
      status: targetStatus,
      sort: nextSort,
      seo_title: input.seo_title ?? null,
      seo_description: input.seo_description ?? null,
      measurements: input.measurements ?? null,
      characteristics: input.characteristics ?? [],
      shipping_returns_policy: input.shipping_returns_policy ?? null,
      care_instructions: input.care_instructions ?? null,
      why_we_made_it: input.why_we_made_it ?? null,
      access_months: input.type === "access" ? (input.access_months ?? 12) : null,
      requires_shipping: requiresShipping,
      stock: input.type === "physical" ? (input.stock ?? null) : null,
      weight_grams: input.type === "physical" ? (input.weight_grams ?? null) : null,
      livemode,
      updated_by: auth.userId,
    })
    .select("*")
    .single();

  if (insertErr || !created) {
    if (insertErr?.code === "23505") {
      return jsonNoStore({ error: "A product with this slug already exists." }, 409);
    }
    console.error(JSON.stringify({ event: "store_product_create_db_error", code: insertErr?.code ?? null }));
    return jsonNoStore({ error: "Failed to create product." }, 500);
  }

  if (!stripeReady) {
    const { data: defaultVariant, error: defVarErr } = await service
      .from("store_product_variants")
      .insert({
        product_id: created.id,
        title: "Default",
        is_default: true,
        stock: created.type === "physical" ? (created.stock ?? 0) : 0,
        track_inventory: created.type === "physical" && created.stock !== null,
        allow_backorder: false,
        low_stock_threshold: 5,
        active: true,
        position: 0,
        stripe_product_id: null,
        livemode,
      })
      .select("*")
      .single();

    if (defVarErr || !defaultVariant) {
      await service.from("store_products").delete().eq("id", created.id);
      return jsonNoStore({ error: "Failed to initialize product variant." }, 500);
    }

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_products",
      rowId: created.id,
      action: "CREATE_STORE_PRODUCT",
      newData: created,
    });

    let createdImages: Database["public"]["Tables"]["store_product_images"]["Row"][] = [];
    if (input.images && input.images.length > 0) {
      const rows = input.images.map((img, idx) => ({
        product_id: created.id,
        r2_key: img.r2_key,
        alt: img.alt?.trim() || created.name,
        sort: idx,
      }));
      const { data: insertedImgs } = await service
        .from("store_product_images")
        .insert(rows)
        .select("*");
      createdImages = insertedImgs ?? [];
    }

    return jsonNoStore({ product: created, price: null, images: createdImages }, 201);
  }

  try {
    const stripe = getAdminStripe();
    const stripeProduct = await stripe.products.create(
      {
        name: created.name,
        description: created.description ?? undefined,
        active: targetStatus === "active",
        metadata: {
          galene_managed: "true",
          galene_product_id: created.id,
          galene_slug: created.slug,
          galene_type: created.type,
        },
      },
      { idempotencyKey: stripeIdempotencyKey("prod-create", [created.id]) }
    );

    const { data: synced, error: syncErr } = await service
      .from("store_products")
      .update({
        stripe_product_id: stripeProduct.id,
        livemode: Boolean(stripeProduct.livemode),
        updated_by: auth.userId,
      })
      .eq("id", created.id)
      .select("*")
      .single();

    if (syncErr || !synced) {
      throw syncErr ?? new Error("Failed to store stripe_product_id");
    }

    // Create the initial Default variant (every product has >= 1 variant)
    const { data: defaultVariant, error: defVarErr } = await service
      .from("store_product_variants")
      .insert({
        product_id: synced.id,
        title: "Default",
        is_default: true,
        stock: synced.type === "physical" ? (synced.stock ?? 0) : 0,
        track_inventory: synced.type === "physical" && synced.stock !== null,
        allow_backorder: false,
        low_stock_threshold: 5,
        active: true,
        position: 0,
        stripe_product_id: stripeProduct.id,
        livemode: Boolean(stripeProduct.livemode),
      })
      .select("*")
      .single();

    if (defVarErr || !defaultVariant) {
      throw defVarErr ?? new Error("Failed to create default variant");
    }

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_products",
      rowId: synced.id,
      action: "CREATE_STORE_PRODUCT",
      newData: synced,
    });

    let createdPrice = null;
    if (input.initial_price) {
      const stripePrice = await stripe.prices.create(
        {
          product: stripeProduct.id,
          unit_amount: input.initial_price.amount,
          currency: input.initial_price.currency,
          active: true,
          metadata: {
            galene_managed: "true",
            galene_product_id: synced.id,
            galene_variant_id: defaultVariant.id,
          },
        },
        {
          idempotencyKey: stripeIdempotencyKey("price-init", [
            synced.id,
            defaultVariant.id,
            input.initial_price.currency,
            input.initial_price.amount,
          ]),
        }
      );

      const { data: priceRow, error: priceErr } = await service
        .from("store_product_prices")
        .insert({
          product_id: synced.id,
          variant_id: defaultVariant.id,
          stripe_price_id: stripePrice.id,
          amount: input.initial_price.amount,
          currency: input.initial_price.currency,
          interval: null,
          active: true,
          livemode: Boolean(stripePrice.livemode),
        })
        .select("*")
        .single();

      if (priceErr) throw priceErr;
      createdPrice = priceRow;

      await stripe.products.update(
        stripeProduct.id,
        { default_price: stripePrice.id },
        { idempotencyKey: stripeIdempotencyKey("prod-def-price", [stripeProduct.id, stripePrice.id]) }
      );

      await logAdminAudit({
        actor: auth.userId,
        tableName: "store_product_prices",
        rowId: priceRow.id,
        action: "CREATE_STORE_PRICE",
        newData: priceRow,
      });
    }

    let createdImages: Database["public"]["Tables"]["store_product_images"]["Row"][] = [];
    if (input.images && input.images.length > 0) {
      const rows = input.images.map((img, idx) => ({
        product_id: synced.id,
        r2_key: img.r2_key,
        alt: img.alt?.trim() || synced.name,
        sort: idx,
      }));
      const { data: insertedImgs } = await service
        .from("store_product_images")
        .insert(rows)
        .select("*");
      createdImages = insertedImgs ?? [];
      if (createdImages.length > 0) {
        await syncStripeProductImages(synced.id, stripeProduct.id, createdImages[0].id);
      }
    }

    return jsonNoStore({ product: synced, price: createdPrice, images: createdImages }, 201);
  } catch (err) {
    // Roll back the unsynced draft row if Stripe product creation failed
    await service.from("store_products").delete().eq("id", created.id);
    console.error(
      JSON.stringify({
        event: "store_product_create_stripe_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to sync product with Stripe." }, 502);
  }
}
