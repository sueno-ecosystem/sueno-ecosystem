import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import {
  getAdminStripe,
  getAdminStripeLivemode,
  isAdminStripeConfigured,
} from "@/lib/stripe";
import {
  AmountSchema,
  CurrencySchema,
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";
import {
  ensureVariantStripeProduct,
  setVariantStripePrice,
} from "@/lib/store-variant-stripe";

const OptionInputSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    values: z
      .array(
        z
          .object({
            value: z.string().trim().min(1).max(60),
            swatch_hex: z
              .string()
              .regex(/^#[0-9A-Fa-f]{6}$/)
              .nullable()
              .optional(),
          })
          .strict()
      )
      .min(1)
      .max(20),
  })
  .strict();

const SyncOptionsSchema = z
  .object({
    options: z.array(OptionInputSchema).max(3),
  })
  .strict();

const UpdateVariantSchema = z
  .object({
    action: z.literal("update"),
    variantId: UuidSchema,
    sku: z
      .string()
      .trim()
      .max(80)
      .regex(/^[A-Za-z0-9._-]*$/)
      .nullable()
      .optional(),
    stock: z.number().int().min(-10000).max(1_000_000).optional(),
    track_inventory: z.boolean().optional(),
    allow_backorder: z.boolean().optional(),
    low_stock_threshold: z.number().int().min(0).max(100_000).optional(),
    image_id: UuidSchema.nullable().optional(),
    active: z.boolean().optional(),
    price: z
      .object({
        amount: AmountSchema,
        currency: CurrencySchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const BulkVariantsSchema = z
  .object({
    action: z.literal("bulk"),
    variantIds: z.array(UuidSchema).min(1).max(100),
    stock: z.number().int().min(0).max(1_000_000).optional(),
    active: z.boolean().optional(),
    price: z
      .object({
        amount: AmountSchema,
        currency: CurrencySchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const PatchVariantsSchema = z.discriminatedUnion("action", [
  UpdateVariantSchema,
  BulkVariantsSchema,
]);

function cartesian<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [];
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((prev) => curr.map((item) => [...prev, item])),
    [[]]
  );
}

/**
 * POST /api/store-products/[id]/variants
 * Replaces product options (up to 3) and auto-generates variant combinations
 * while preserving existing variant metadata (SKU, stock, Stripe Product) by title.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "Invalid product ID" }, 400);
  const productId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = SyncOptionsSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid options payload" }, 400);

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();

  const { data: product } = await service
    .from("store_products")
    .select("id, name, description, type, status, stripe_product_id, livemode")
    .eq("id", productId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

  const combosCount = parsed.data.options.reduce((acc, o) => acc * o.values.length, 1);
  if (combosCount > 60) {
    return jsonNoStore({ error: "Maximum 60 variant combinations per product." }, 400);
  }

  try {
    // 1. Replace options & values
    await service.from("store_product_options").delete().eq("product_id", productId);

    const insertedOptionValues: Array<Array<{ id: string; value: string }>> = [];
    for (let i = 0; i < parsed.data.options.length; i++) {
      const opt = parsed.data.options[i];
      const { data: optRow, error: optErr } = await service
        .from("store_product_options")
        .insert({ product_id: productId, name: opt.name, position: i + 1 })
        .select("id")
        .single();
      if (optErr || !optRow) throw optErr ?? new Error("Failed to insert option");

      const valRows = opt.values.map((v, idx) => ({
        option_id: optRow.id,
        value: v.value,
        position: idx,
        swatch_hex: v.swatch_hex ?? null,
      }));
      const { data: createdVals, error: valErr } = await service
        .from("store_product_option_values")
        .insert(valRows)
        .select("id, value")
        .order("position", { ascending: true });
      if (valErr || !createdVals) throw valErr ?? new Error("Failed to insert option values");
      insertedOptionValues.push(createdVals);
    }

    // 2. Load existing variants & active base prices so new variants inherit prices
    const [{ data: existingVariants }, { data: existingPrices }] = await Promise.all([
      service.from("store_product_variants").select("*").eq("product_id", productId),
      service
        .from("store_product_prices")
        .select("*")
        .eq("product_id", productId)
        .eq("active", true)
        .eq("livemode", livemode),
    ]);

    const existingByTitle = new Map(
      (existingVariants ?? []).map((v) => [v.title.toLowerCase(), v])
    );
    const defaultPriceByCurrency = new Map<string, { amount: number; interval: "month" | "year" | null }>();
    for (const pr of existingPrices ?? []) {
      if (!defaultPriceByCurrency.has(pr.currency)) {
        defaultPriceByCurrency.set(pr.currency, {
          amount: pr.amount,
          interval: pr.interval === "month" || pr.interval === "year" ? pr.interval : null,
        });
      }
    }

    const stripe = isAdminStripeConfigured() ? getAdminStripe() : null;

    // 3. Generate desired variant list
    const combos = cartesian(insertedOptionValues);
    const targetSpecs =
      combos.length === 0
        ? [{ title: "Default", isDefault: true, valueIds: [] as string[] }]
        : combos.map((combo) => ({
            title: combo.map((c) => c.value).join(" / "),
            isDefault: false,
            valueIds: combo.map((c) => c.id),
          }));

    const keptIds = new Set<string>();
    const resultVariants = [];

    for (let idx = 0; idx < targetSpecs.length; idx++) {
      const spec = targetSpecs[idx];
      const match = existingByTitle.get(spec.title.toLowerCase());
      let variantRow = match ?? null;

      if (variantRow) {
        const { data: upd, error: updErr } = await service
          .from("store_product_variants")
          .update({ position: idx, is_default: spec.isDefault, active: true })
          .eq("id", variantRow.id)
          .select("*")
          .single();
        if (updErr || !upd) throw updErr ?? new Error("Failed to update variant");
        variantRow = upd;
      } else {
        const { data: ins, error: insErr } = await service
          .from("store_product_variants")
          .insert({
            product_id: productId,
            title: spec.title,
            is_default: spec.isDefault,
            stock: 0,
            track_inventory: product.type === "physical",
            allow_backorder: false,
            low_stock_threshold: 5,
            active: true,
            position: idx,
            stripe_product_id: spec.isDefault ? product.stripe_product_id : null,
            livemode,
          })
          .select("*")
          .single();
        if (insErr || !ins) throw insErr ?? new Error("Failed to create variant");
        variantRow = ins;
      }

      keptIds.add(variantRow.id);

      // Re-link variant values
      await service
        .from("store_product_variant_values")
        .delete()
        .eq("variant_id", variantRow.id);
      if (spec.valueIds.length > 0) {
        const { error: joinErr } = await service
          .from("store_product_variant_values")
          .insert(
            spec.valueIds.map((optionValueId) => ({
              variant_id: variantRow!.id,
              option_value_id: optionValueId,
            }))
          );
        if (joinErr) throw joinErr;
      }

      if (stripe) {
        // Ensure dedicated Stripe Product + active prices per currency
        variantRow = await ensureVariantStripeProduct(stripe, service, product, variantRow);
        for (const [cur, info] of defaultPriceByCurrency.entries()) {
          if (cur === "usd" || cur === "cop") {
            await setVariantStripePrice({
              stripe,
              service,
              actorId: auth.userId,
              product,
              variant: variantRow,
              amount: info.amount,
              currency: cur,
              interval: info.interval,
              markCustomPrice: false,
            });
          }
        }
      }

      resultVariants.push(variantRow);
    }

    // Deactivate orphaned variants (never delete if referenced by orders)
    for (const v of existingVariants ?? []) {
      if (!keptIds.has(v.id)) {
        await service
          .from("store_product_variants")
          .update({ active: false, is_default: false })
          .eq("id", v.id);
      }
    }

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_product_variants",
      rowId: productId,
      action: "SYNC_PRODUCT_VARIANTS",
      newData: { count: resultVariants.length, options: parsed.data.options.map((o) => o.name) },
    });

    return jsonNoStore({ variants: resultVariants });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "store_variants_sync_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to sync variants." }, 500);
  }
}

/**
 * PATCH /api/store-products/[id]/variants
 * Update a single variant or bulk-edit stock/active/price.
 * Price changes are strictly owner-only.
 */
export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "Invalid product ID" }, 400);
  const productId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = PatchVariantsSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  if (parsed.data.price) {
    if (auth.role !== "owner") {
      return jsonNoStore({ error: "Only owners can change variant prices." }, 403);
    }
    if (!isAdminStripeConfigured()) {
      return jsonNoStore(
        { error: "Conecta Stripe para asignar o modificar precios de variantes." },
        503
      );
    }
  }

  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();

  const { data: product } = await service
    .from("store_products")
    .select("id, name, description, type, status, stripe_product_id, livemode")
    .eq("id", productId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

  try {
    const stripe = parsed.data.price ? getAdminStripe() : null;

    if (parsed.data.action === "update") {
      const { variantId, price, ...fields } = parsed.data;
      const updatePatch: Database["public"]["Tables"]["store_product_variants"]["Update"] = {};
      if (fields.sku !== undefined) updatePatch.sku = fields.sku || null;
      if (fields.stock !== undefined) updatePatch.stock = fields.stock;
      if (fields.track_inventory !== undefined) updatePatch.track_inventory = fields.track_inventory;
      if (fields.allow_backorder !== undefined) updatePatch.allow_backorder = fields.allow_backorder;
      if (fields.low_stock_threshold !== undefined) {
        updatePatch.low_stock_threshold = fields.low_stock_threshold;
      }
      if (fields.image_id !== undefined) updatePatch.image_id = fields.image_id;
      if (fields.active !== undefined) updatePatch.active = fields.active;

      const { data: updated, error: updErr } = await service
        .from("store_product_variants")
        .update(updatePatch)
        .eq("id", variantId)
        .eq("product_id", productId)
        .select("*")
        .single();

      if (updErr || !updated) {
        return jsonNoStore({ error: updErr?.message ?? "Variant not found." }, 400);
      }

      if (price && stripe) {
        await setVariantStripePrice({
          stripe,
          service,
          actorId: auth.userId,
          product,
          variant: updated,
          amount: price.amount,
          currency: price.currency,
          interval: null,
          markCustomPrice: true,
        });
      }

      await logAdminAudit({
        actor: auth.userId,
        tableName: "store_product_variants",
        rowId: updated.id,
        action: "UPDATE_VARIANT",
        newData: updatePatch as never,
      });

      return jsonNoStore({ variant: updated });
    }

    // Bulk action
    const { variantIds, stock, active, price } = parsed.data;
    const bulkPatch: Database["public"]["Tables"]["store_product_variants"]["Update"] = {};
    if (stock !== undefined) bulkPatch.stock = stock;
    if (active !== undefined) bulkPatch.active = active;

    if (Object.keys(bulkPatch).length > 0) {
      const { error: bulkErr } = await service
        .from("store_product_variants")
        .update(bulkPatch)
        .eq("product_id", productId)
        .in("id", variantIds);
      if (bulkErr) throw bulkErr;
    }

    if (price && stripe) {
      const { data: targetVariants } = await service
        .from("store_product_variants")
        .select("*")
        .eq("product_id", productId)
        .in("id", variantIds);

      for (const v of targetVariants ?? []) {
        await setVariantStripePrice({
          stripe,
          service,
          actorId: auth.userId,
          product,
          variant: v,
          amount: price.amount,
          currency: price.currency,
          interval: null,
          markCustomPrice: false,
        });
      }
    }

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_product_variants",
      rowId: productId,
      action: "BULK_UPDATE_VARIANTS",
      newData: { count: variantIds.length, ...bulkPatch, priceChanged: Boolean(price) },
    });

    return jsonNoStore({ ok: true });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "store_variants_patch_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to update variants." }, 500);
  }
}
