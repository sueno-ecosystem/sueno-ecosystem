import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import {
  UuidSchema,
  jsonNoStore,
  readStrictJson,
  requireStoreAdmin,
} from "@/lib/store-products-api";

const UpdateInventorySchema = z
  .object({
    stock: z.number().int().min(0).max(1_000_000).optional(),
    low_stock_threshold: z.number().int().min(0).max(10_000).optional(),
    track_inventory: z.boolean().optional(),
    allow_backorder: z.boolean().optional(),
  })
  .strict();

const MarkNotifiedSchema = z
  .object({
    action: z.literal("mark_notified"),
  })
  .strict();

export async function PATCH(
  req: Request,
  context: { params: Promise<{ variantId: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const { variantId: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "ID de variante inválido." }, 400);
  const variantId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = UpdateInventorySchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Datos de inventario inválidos." }, 400);

  const service = createServiceClient();
  const livemode = getAdminStripeLivemode();

  const { data: existing, error: fetchErr } = await service
    .from("store_product_variants")
    .select("*")
    .eq("id", variantId)
    .eq("livemode", livemode)
    .maybeSingle();

  if (fetchErr) return jsonNoStore({ error: "No se pudo cargar el inventario." }, 500);
  if (!existing) return jsonNoStore({ error: "Variante no encontrada." }, 404);

  const patch: Database["public"]["Tables"]["store_product_variants"]["Update"] = {};
  if (parsed.data.stock !== undefined) patch.stock = parsed.data.stock;
  if (parsed.data.low_stock_threshold !== undefined) {
    patch.low_stock_threshold = parsed.data.low_stock_threshold;
  }
  if (parsed.data.track_inventory !== undefined) {
    patch.track_inventory = parsed.data.track_inventory;
  }
  if (parsed.data.allow_backorder !== undefined) {
    patch.allow_backorder = parsed.data.allow_backorder;
  }

  const { data: updated, error: updateErr } = await service
    .from("store_product_variants")
    .update(patch)
    .eq("id", variantId)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return jsonNoStore({ error: "No se pudo actualizar el inventario." }, 500);
  }

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_product_variants",
    rowId: variantId,
    action: "UPDATE_INVENTORY",
    oldData: existing,
    newData: updated,
  });

  return jsonNoStore({ variant: updated }, 200);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ variantId: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor"]);
  if (!auth.ok) return auth.response;

  const { variantId: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "ID de variante inválido." }, 400);
  const variantId = idParsed.data;

  const bodyRes = await readStrictJson(req);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = MarkNotifiedSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Acción inválida." }, 400);

  const service = createServiceClient();
  const livemode = getAdminStripeLivemode();
  const nowIso = new Date().toISOString();

  const { error } = await service
    .from("store_restock_requests")
    .update({ notified_at: nowIso })
    .eq("variant_id", variantId)
    .eq("livemode", livemode)
    .is("notified_at", null);

  if (error) return jsonNoStore({ error: "No se pudieron marcar los avisos." }, 500);

  await logAdminAudit({
    actor: auth.userId,
    tableName: "store_restock_requests",
    rowId: variantId,
    action: "MARK_RESTOCK_NOTIFIED",
    newData: { variant_id: variantId, notified_at: nowIso },
  });

  return jsonNoStore({ ok: true, notified_at: nowIso }, 200);
}
