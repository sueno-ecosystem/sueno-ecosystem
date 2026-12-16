import "server-only";

import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createServiceClient, isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminStripe, isAdminStripeConfigured, stripeIdempotencyKey } from "@/lib/stripe";
import { mediaPublicUrl } from "@/lib/media/storage";
import type { AdminRole } from "@/lib/auth";

export const MAX_BODY_BYTES = 10_240;

export const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
} as const;

export const UuidSchema = z.string().uuid();

export const SlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers, and hyphens only");

export const CurrencySchema = z.enum(["usd", "cop"]);

export const AmountSchema = z
  .number()
  .int()
  .min(50, "Minimum amount is 50 minor units")
  .max(10_000_000_000, "Amount exceeds maximum limit");

export const R2ProductKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^products\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/, "Invalid product R2 key");

export function jsonNoStore(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE_HEADERS });
}

export async function requireStoreAdmin(
  allowedRoles: readonly AdminRole[],
  options?: { requireStripe?: boolean }
): Promise<
  | { ok: true; userId: string; role: AdminRole }
  | { ok: false; response: Response }
> {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return { ok: false, response: jsonNoStore({ error: "Supabase not configured" }, 503) };
  }
  if (options?.requireStripe && !isAdminStripeConfigured()) {
    return {
      ok: false,
      response: jsonNoStore(
        { error: "Conecta la clave de Stripe (rk_*) para gestionar precios, cobros o publicar productos." },
        503
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false, response: jsonNoStore({ error: "Unauthorized" }, 401) };
  }

  const { data: role } = await supabase.rpc("admin_role");
  if (
    (role !== "owner" && role !== "editor" && role !== "reviewer") ||
    !allowedRoles.includes(role)
  ) {
    return { ok: false, response: jsonNoStore({ error: "Forbidden" }, 403) };
  }

  return { ok: true, userId: user.id, role };
}

export async function readStrictJson(
  req: Request
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const cl = req.headers.get("content-length");
  if (cl && Number(cl) > MAX_BODY_BYTES) {
    return { ok: false, response: jsonNoStore({ error: "Payload too large" }, 413) };
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return { ok: false, response: jsonNoStore({ error: "Payload too large" }, 413) };
  }

  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false, response: jsonNoStore({ error: "Invalid JSON" }, 400) };
  }
}

/**
 * Pushes the product's ordered R2 image public URLs (up to Stripe's 8-image limit)
 * to the corresponding Stripe Product.
 */
export async function syncStripeProductImages(
  productId: string,
  stripeProductId: string,
  nonce: string
): Promise<void> {
  if (!isAdminStripeConfigured()) return;
  const service = createServiceClient();
  const { data: imgs } = await service
    .from("store_product_images")
    .select("r2_key")
    .eq("product_id", productId)
    .order("sort", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(8);

  const urls = (imgs ?? [])
    .map((img) => mediaPublicUrl(img.r2_key))
    .filter((u): u is string => Boolean(u && u.startsWith("https://")));

  const stripe = getAdminStripe();
  await stripe.products.update(
    stripeProductId,
    { images: urls },
    { idempotencyKey: stripeIdempotencyKey("prod-imgs", [stripeProductId, nonce, urls.join(",")]) }
  );
}
