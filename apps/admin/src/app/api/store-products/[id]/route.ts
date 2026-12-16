import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import {
  getAdminStripe,
  getAdminStripeLivemode,
  isAdminStripeConfigured,
  stripeIdempotencyKey,
} from "@/lib/stripe";
import {
  SlugSchema,
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const CharacteristicItemSchema = z
  .object({
    label: z.string().trim().min(1).max(120),
    value: z.string().trim().min(1).max(400),
  })
  .strict();

const UpdateStoreProductSchema = z
  .object({
    slug: SlugSchema.optional(),
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    status: z.enum(["draft", "active", "archived"]).optional(),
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
    sort: z.number().int().min(0).max(100_000).optional(),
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
    return jsonNoStore({ error: "Invalid product ID" }, 400);
  }
  const productId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = UpdateStoreProductSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return jsonNoStore({ error: "Invalid request body" }, 400);
  }

  const patch = parsed.data;
  const livemode = getAdminStripeLivemode();
  const service = createServiceClient();

  const { data: existing, error: fetchErr } = await service
    .from("store_products")
    .select("*")
    .eq("id", productId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (fetchErr) {
    return jsonNoStore({ error: "Failed to load product." }, 500);
  }
  if (!existing) {
    return jsonNoStore({ error: "Product not found." }, 404);
  }

  // Require at least one active price before setting status to active.
  if (patch.status === "active" && existing.status !== "active") {
    const { count } = await service
      .from("store_product_prices")
      .select("id", { count: "exact", head: true })
      .eq("product_id", productId)
      .eq("active", true);

    if (!count || count < 1) {
      return jsonNoStore(
        { error: "Add an active price before publishing this product." },
        400
      );
    }
  }

  const nextName = patch.name ?? existing.name;
  const nextSlug = patch.slug ?? existing.slug;
  const nextDescription =
    patch.description !== undefined ? patch.description : existing.description;
  const nextStatus = patch.status ?? existing.status;
  const stripeReady = isAdminStripeConfigured();

  if (nextStatus === "active" && !stripeReady) {
    return jsonNoStore(
      {
        error:
          "Conecta Stripe antes de publicar este producto en la tienda. Puedes seguir guardando cambios como borrador.",
      },
      503
    );
  }

  try {
    let stripeProductId = existing.stripe_product_id;
    const updateNonce = Date.now();

    if (stripeReady) {
      const stripe = getAdminStripe();
      if (!stripeProductId) {
        const created = await stripe.products.create(
          {
            name: nextName,
            description: nextDescription ?? undefined,
            active: nextStatus === "active",
            metadata: {
              galene_managed: "true",
              galene_product_id: existing.id,
              galene_slug: nextSlug,
              galene_type: existing.type,
            },
          },
          { idempotencyKey: stripeIdempotencyKey("prod-create", [existing.id]) }
        );
        stripeProductId = created.id;
      } else {
        await stripe.products.update(
          stripeProductId,
          {
            name: nextName,
            description: nextDescription ?? "",
            active: nextStatus === "active",
            metadata: {
              galene_managed: "true",
              galene_product_id: existing.id,
              galene_slug: nextSlug,
              galene_type: existing.type,
            },
          },
          {
            idempotencyKey: stripeIdempotencyKey("prod-update", [
              stripeProductId,
              nextName,
              nextSlug,
              nextStatus,
              nextDescription ?? "",
              updateNonce,
            ]),
          }
        );
      }
    }

    const updatePayload = {
      ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.seo_title !== undefined ? { seo_title: patch.seo_title } : {}),
      ...(patch.seo_description !== undefined ? { seo_description: patch.seo_description } : {}),
      ...(patch.measurements !== undefined ? { measurements: patch.measurements } : {}),
      ...(patch.characteristics !== undefined ? { characteristics: patch.characteristics } : {}),
      ...(patch.shipping_returns_policy !== undefined
        ? { shipping_returns_policy: patch.shipping_returns_policy }
        : {}),
      ...(patch.care_instructions !== undefined
        ? { care_instructions: patch.care_instructions }
        : {}),
      ...(patch.why_we_made_it !== undefined ? { why_we_made_it: patch.why_we_made_it } : {}),
      ...(patch.access_months !== undefined
        ? { access_months: existing.type === "access" ? patch.access_months : null }
        : {}),
      ...(patch.requires_shipping !== undefined
        ? { requires_shipping: existing.type === "physical" ? patch.requires_shipping : false }
        : {}),
      ...(patch.stock !== undefined
        ? { stock: existing.type === "physical" ? patch.stock : null }
        : {}),
      ...(patch.weight_grams !== undefined
        ? { weight_grams: existing.type === "physical" ? patch.weight_grams : null }
        : {}),
      ...(patch.sort !== undefined ? { sort: patch.sort } : {}),
      stripe_product_id: stripeProductId,
      updated_by: auth.userId,
    };

    const { data: updated, error: updateErr } = await service
      .from("store_products")
      .update(updatePayload)
      .eq("id", productId)
      .select("*")
      .single();

    if (updateErr || !updated) {
      if (updateErr?.code === "23505") {
        return jsonNoStore({ error: "A product with this slug already exists." }, 409);
      }
      throw updateErr ?? new Error("Failed to update product");
    }

    const action =
      patch.status === "archived" && existing.status !== "archived"
        ? "ARCHIVE_STORE_PRODUCT"
        : existing.status === "archived" && patch.status && patch.status !== "archived"
          ? "UNARCHIVE_STORE_PRODUCT"
          : "UPDATE_STORE_PRODUCT";

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_products",
      rowId: updated.id,
      action,
      oldData: existing,
      newData: updated,
    });

    return jsonNoStore({ product: updated });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "store_product_update_error",
        type: err instanceof Error ? err.name : "unknown",
      })
    );
    return jsonNoStore({ error: "Failed to update product." }, 500);
  }
}
