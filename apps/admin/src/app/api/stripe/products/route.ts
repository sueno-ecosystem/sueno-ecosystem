import Stripe from "stripe";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BODY_BYTES = 10_240;

const UpdateStripeProductSchema = z
  .object({
    productId: z.string().trim().min(1).max(128),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    imageUrl: z.string().trim().max(500).url().nullable().optional(),
  })
  .strict();

function isAllowedImageUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "media.galenerituals.com") return true;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
      const sbHost = new URL(supabaseUrl).hostname.toLowerCase();
      if (host === sbHost) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) {
    return Response.json({ error: "Stripe not configured" }, { status: 503 });
  }
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: role } = await supabase.rpc("admin_role");
  if (role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = UpdateStripeProductSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { productId, name, description, imageUrl } = parsed.data;
  if (imageUrl && !isAllowedImageUrl(imageUrl)) {
    return Response.json({ error: "Image URL host not allowed" }, { status: 400 });
  }

  try {
    const stripe = new Stripe(secret);
    const prev = await stripe.products.retrieve(productId);
    const updated = await stripe.products.update(productId, {
      name,
      description: description || undefined,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    });

    await supabase.rpc("log_stripe_product_audit" as never, {
      p_row_id: updated.id,
      p_old: {
        name: prev.name,
        description: prev.description,
        images: prev.images,
      },
      p_new: {
        name: updated.name,
        description: updated.description,
        images: updated.images,
      },
    } as never);

    return Response.json(
      {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        images: updated.images,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    console.error(JSON.stringify({ event: "stripe_product_update_error" }));
    return Response.json({ error: "Failed to update Stripe product" }, { status: 500 });
  }
}
