import { z } from "zod";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode, isAdminStripeConfigured } from "@/lib/stripe";
import {
  R2ProductKeySchema,
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
  syncStripeProductImages,
} from "@/lib/store-products-api";

const AddImageSchema = z
  .object({
    r2_key: R2ProductKeySchema,
    alt: z.string().trim().max(200).optional(),
  })
  .strict();

const PatchImagesSchema = z.union([
  z
    .object({
      action: z.literal("reorder"),
      imageIds: z.array(UuidSchema).min(1).max(20),
    })
    .strict(),
  z
    .object({
      action: z.literal("alt"),
      imageId: UuidSchema,
      alt: z.string().trim().max(200),
    })
    .strict(),
]);

const DeleteImageSchema = z
  .object({
    imageId: UuidSchema,
  })
  .strict();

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

  const parsed = AddImageSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  const service = createServiceClient();
  const { data: product } = await service
    .from("store_products")
    .select("id, stripe_product_id")
    .eq("id", productId)
    .eq("livemode", getAdminStripeLivemode())
    .maybeSingle();

  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

  const { data: lastImg } = await service
    .from("store_product_images")
    .select("sort")
    .eq("product_id", productId)
    .order("sort", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextSort = (lastImg?.sort ?? -1) + 1;

  const { data: created, error } = await service
    .from("store_product_images")
    .insert({
      product_id: productId,
      r2_key: parsed.data.r2_key,
      alt: parsed.data.alt ?? "",
      sort: nextSort,
    })
    .select("*")
    .single();

  if (error || !created) {
    return jsonNoStore({ error: "Failed to add image." }, 500);
  }

  if (product.stripe_product_id && isAdminStripeConfigured()) {
    await syncStripeProductImages(productId, product.stripe_product_id, created.id);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_product_images",
    rowId: created.id,
    action: "ADD_STORE_PRODUCT_IMAGE",
    newData: created,
  });

  return jsonNoStore({ image: created }, 201);
}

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

  const parsed = PatchImagesSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  const service = createServiceClient();
  const { data: product } = await service
    .from("store_products")
    .select("id, stripe_product_id")
    .eq("id", productId)
    .eq("livemode", getAdminStripeLivemode())
    .maybeSingle();
  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

  if (parsed.data.action === "alt") {
    const { imageId, alt } = parsed.data;
    const { data: prev } = await service
      .from("store_product_images")
      .select("*")
      .eq("id", imageId)
      .eq("product_id", productId)
      .maybeSingle();
    if (!prev) return jsonNoStore({ error: "Image not found." }, 404);

    const { data: updated, error } = await service
      .from("store_product_images")
      .update({ alt })
      .eq("id", imageId)
      .eq("product_id", productId)
      .select("*")
      .single();

    if (error || !updated) return jsonNoStore({ error: "Failed to update image." }, 500);

    await logAdminAudit({
      actor: auth.userId,
      tableName: "store_product_images",
      rowId: updated.id,
      action: "UPDATE_STORE_PRODUCT_IMAGE",
      oldData: prev,
      newData: updated,
    });

    return jsonNoStore({ image: updated });
  }

  // Reorder
  const { imageIds } = parsed.data;
  for (let i = 0; i < imageIds.length; i += 1) {
    const { error } = await service
      .from("store_product_images")
      .update({ sort: i })
      .eq("id", imageIds[i])
      .eq("product_id", productId);
    if (error) return jsonNoStore({ error: "Failed to reorder images." }, 500);
  }

  if (product.stripe_product_id && isAdminStripeConfigured()) {
    await syncStripeProductImages(productId, product.stripe_product_id, `reorder-${Date.now()}`);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_product_images",
    rowId: productId,
    action: "REORDER_STORE_PRODUCT_IMAGES",
    newData: { imageIds },
  });

  return jsonNoStore({ ok: true });
}

export async function DELETE(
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

  const parsed = DeleteImageSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Invalid request body" }, 400);

  const service = createServiceClient();
  const { data: product } = await service
    .from("store_products")
    .select("id, stripe_product_id")
    .eq("id", productId)
    .eq("livemode", getAdminStripeLivemode())
    .maybeSingle();
  if (!product) return jsonNoStore({ error: "Product not found." }, 404);

  const { data: prev } = await service
    .from("store_product_images")
    .select("*")
    .eq("id", parsed.data.imageId)
    .eq("product_id", productId)
    .maybeSingle();
  if (!prev) return jsonNoStore({ error: "Image not found." }, 404);

  const { error } = await service
    .from("store_product_images")
    .delete()
    .eq("id", prev.id)
    .eq("product_id", productId);

  if (error) return jsonNoStore({ error: "Failed to remove image." }, 500);

  if (product.stripe_product_id && isAdminStripeConfigured()) {
    await syncStripeProductImages(productId, product.stripe_product_id, `del-${prev.id}`);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_product_images",
    rowId: prev.id,
    action: "DELETE_STORE_PRODUCT_IMAGE",
    oldData: prev,
  });

  return jsonNoStore({ ok: true });
}
