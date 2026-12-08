import { z } from "zod";
import type { Database } from "@galene/shared";
import { createServiceClient, logAdminAudit } from "@/lib/supabase/service";
import { getAdminStripeLivemode } from "@/lib/stripe";
import { getEmailTemplates } from "@/lib/settings";
import { buildRestockTemplate } from "@/lib/mailto";
import { sendGaleneEmail } from "@/lib/resend";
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
    movement_type: z.enum(["restock_batch", "adjustment"]).optional(),
    reason: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

const InventoryPostSchema = z
  .object({
    action: z.enum(["mark_notified", "send_restock_emails"]),
  })
  .strict();

export async function GET(
  _req: Request,
  context: { params: Promise<{ variantId: string }> }
) {
  const auth = await requireStoreAdmin(["owner", "editor", "reviewer"]);
  if (!auth.ok) return auth.response;

  const { variantId: rawId } = await context.params;
  const idParsed = UuidSchema.safeParse(rawId);
  if (!idParsed.success) return jsonNoStore({ error: "ID de variante inválido." }, 400);

  const service = createServiceClient();
  const { data: movements, error } = await service
    .from("inventory_movements")
    .select("*")
    .eq("variant_id", idParsed.data)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return jsonNoStore({ error: "No se pudo cargar el historial." }, 500);
  return jsonNoStore({ movements: movements ?? [] }, 200);
}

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

  // Record immutable ledger entry whenever stock changed
  if (parsed.data.stock !== undefined && parsed.data.stock !== existing.stock) {
    const delta = parsed.data.stock - existing.stock;
    const movementType = parsed.data.movement_type ?? (delta > 0 ? "restock_batch" : "adjustment");
    await service.from("inventory_movements").insert({
      variant_id: variantId,
      product_id: existing.product_id,
      type: movementType,
      quantity_delta: delta,
      stock_after: updated.stock,
      reason:
        parsed.data.reason?.trim() ||
        (movementType === "restock_batch" ? "Ingreso de lote / reposición" : "Ajuste manual"),
      sku: existing.sku,
      actor_id: auth.userId,
      livemode,
    });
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

  const parsed = InventoryPostSchema.safeParse(bodyRes.data);
  if (!parsed.success) return jsonNoStore({ error: "Acción inválida." }, 400);

  const service = createServiceClient();
  const livemode = getAdminStripeLivemode();
  const nowIso = new Date().toISOString();

  if (parsed.data.action === "send_restock_emails") {
    const [{ data: variant }, { data: waiting }] = await Promise.all([
      service
        .from("store_product_variants")
        .select("id, product_id, title")
        .eq("id", variantId)
        .maybeSingle(),
      service
        .from("store_restock_requests")
        .select("id, email")
        .eq("variant_id", variantId)
        .eq("livemode", livemode)
        .is("notified_at", null)
        .limit(100),
    ]);

    if (!variant || !waiting || waiting.length === 0) {
      return jsonNoStore({ ok: true, sentCount: 0, skipped: true }, 200);
    }

    const { data: product } = await service
      .from("store_products")
      .select("name, slug")
      .eq("id", variant.product_id)
      .maybeSingle();

    const templates = await getEmailTemplates();
    const webBaseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_WEB_URL ||
      "https://galenerituals.com"
    ).replace(/\/+$/, "");

    const cleanVariant =
      variant.title && variant.title.trim().toLowerCase() !== "default" ? variant.title : null;
    const restockUrl = `${webBaseUrl}/tienda/${product?.slug ?? ""}`;
    const tpl = buildRestockTemplate(
      {
        productName: product?.name ?? "tu producto",
        variantTitle: cleanVariant,
        productUrl: restockUrl,
      },
      templates.restock
    );

    let sentCount = 0;
    let skipped = false;
    for (const row of waiting) {
      const res = await sendGaleneEmail({
        to: row.email,
        subject: tpl.subject,
        body: tpl.body,
        blocks: tpl.blocks,
        vars: {
          producto: product?.name ?? "tu producto",
          variante: cleanVariant,
          enlace: restockUrl,
        },
      });
      if (res.skipped) {
        skipped = true;
        break;
      }
      if (res.sent) {
        sentCount += 1;
        await service
          .from("store_restock_requests")
          .update({ notified_at: nowIso })
          .eq("id", row.id);
      }
    }

    return jsonNoStore({ ok: true, sentCount, skipped }, 200);
  }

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
