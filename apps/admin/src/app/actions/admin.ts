"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be a valid http(s) URL");

async function requireEditor() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  const { data: canEdit } = await supabase.rpc("can_edit");
  if (!canEdit) throw new Error("Forbidden");
  return { supabase, user };
}

async function requireReviewerOrOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  const { data: role } = await supabase.rpc("admin_role");
  if (role !== "owner" && role !== "reviewer") throw new Error("Forbidden");
  return { supabase, user };
}

async function requireOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  const { data: role } = await supabase.rpc("admin_role");
  if (role !== "owner") throw new Error("Forbidden");
  return { supabase, user };
}

const UuidSchema = z.string().uuid();
const SlugSchema = z.string().trim().min(1).max(120);

// ========== VIDEOS ==========
const VideoPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    slug: SlugSchema.optional(),
    summary: z.string().trim().max(2000).nullable().optional(),
    pillar: z.string().trim().min(1).max(60).optional(),
    sort: z.number().int().min(0).max(100_000).optional(),
    title_es: z.string().trim().max(200).nullable().optional(),
    summary_es: z.string().trim().max(2000).nullable().optional(),
    status: z.enum(["draft", "review", "published", "archived"]).optional(),
    video_key: z.string().trim().max(300).nullable().optional(),
    poster_key: z.string().trim().max(300).nullable().optional(),
    captions_key: z.string().trim().max(300).nullable().optional(),
    captions_es_key: z.string().trim().max(300).nullable().optional(),
    duration_seconds: z.number().int().min(1).max(86_400).nullable().optional(),
    needs_medical_review: z.boolean().optional(),
  })
  .strict();

export async function updateVideoAction(id: string, patch: unknown) {
  const { supabase } = await requireEditor();
  const videoId = UuidSchema.parse(id);
  const v = VideoPatchSchema.parse(patch);
  const { data, error } = await supabase
    .from("videos")
    .update(v)
    .eq("id", videoId)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function toggleVideoTagAction(videoIdRaw: string, slugRaw: string, add: boolean) {
  const { supabase } = await requireEditor();
  const videoId = UuidSchema.parse(videoIdRaw);
  const slug = SlugSchema.parse(slugRaw);
  if (add) {
    const { error } = await supabase.from("video_tags").insert({ video_id: videoId, tag_slug: slug });
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("video_tags")
      .delete()
      .eq("video_id", videoId)
      .eq("tag_slug", slug);
    if (error) return { error: error.message };
  }
  return { ok: true };
}

export async function approveVideoAction(videoIdRaw: string) {
  const { supabase } = await requireReviewerOrOwner();
  const videoId = UuidSchema.parse(videoIdRaw);
  const { error } = await supabase.rpc("approve_video", { p_video: videoId });
  if (error) return { error: error.message };
  const { data } = await supabase.from("videos").select("*").eq("id", videoId).single();
  return { data };
}

// ========== PRODUCTS ==========
const ProductPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    slug: SlugSchema.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    partner_id: UuidSchema.optional(),
    pillar: z.string().trim().max(60).nullable().optional(),
    price_cents: z.number().int().min(0).max(10_000_000).nullable().optional(),
    sort: z.number().int().min(0).max(100_000).optional(),
    claims_reviewed: z.boolean().optional(),
    name_es: z.string().trim().max(200).nullable().optional(),
    description_es: z.string().trim().max(2000).nullable().optional(),
    url: safeHttpUrl.nullable().optional(),
    image_key: z.string().trim().max(300).nullable().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  })
  .strict();

export async function updateProductAction(id: string, patch: unknown) {
  const { supabase } = await requireEditor();
  const productId = UuidSchema.parse(id);
  const p = ProductPatchSchema.parse(patch);
  const { data, error } = await supabase
    .from("products")
    .update(p)
    .eq("id", productId)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

// ========== BUNDLES ==========
const BundlePatchSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    slug: SlugSchema.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    pillar: z.string().trim().max(60).nullable().optional(),
    price_cents: z.number().int().min(0).max(10_000_000).nullable().optional(),
    discount_code: z.string().trim().max(100).nullable().optional(),
    url: safeHttpUrl.nullable().optional(),
    sort: z.number().int().min(0).max(100_000).optional(),
    claims_reviewed: z.boolean().optional(),
    title_es: z.string().trim().max(200).nullable().optional(),
    description_es: z.string().trim().max(2000).nullable().optional(),
    hero_image_key: z.string().trim().max(300).nullable().optional(),
    hero_image_alt: z.string().trim().max(300).nullable().optional(),
    characteristics: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
    measurements: z.string().trim().max(1500).nullable().optional(),
    care_instructions: z.string().trim().max(1500).nullable().optional(),
    shipping_returns_policy: z.string().trim().max(2000).nullable().optional(),
    why_we_made_it: z.string().trim().max(2000).nullable().optional(),
    seo_title: z.string().trim().max(120).nullable().optional(),
    seo_description: z.string().trim().max(320).nullable().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  })
  .strict();

const BundleCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    slug: SlugSchema,
    description: z.string().trim().max(2000).nullable().optional(),
    pillar: z.string().trim().max(60).nullable().optional(),
    price_cents: z.number().int().min(0).max(10_000_000).nullable().optional(),
    discount_code: z.string().trim().max(100).nullable().optional(),
    url: safeHttpUrl.nullable().optional(),
    title_es: z.string().trim().max(200).nullable().optional(),
    description_es: z.string().trim().max(2000).nullable().optional(),
    hero_image_key: z.string().trim().max(300).nullable().optional(),
    hero_image_alt: z.string().trim().max(300).nullable().optional(),
    characteristics: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
    measurements: z.string().trim().max(1500).nullable().optional(),
    care_instructions: z.string().trim().max(1500).nullable().optional(),
    shipping_returns_policy: z.string().trim().max(2000).nullable().optional(),
    why_we_made_it: z.string().trim().max(2000).nullable().optional(),
    seo_title: z.string().trim().max(120).nullable().optional(),
    seo_description: z.string().trim().max(320).nullable().optional(),
    claims_reviewed: z.boolean().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
  })
  .strict();

export async function createBundleAction(input: unknown) {
  const { supabase } = await requireEditor();
  const b = BundleCreateSchema.parse(input);
  const { data, error } = await supabase
    .from("bundles")
    .insert({
      title: b.title,
      slug: b.slug,
      description: b.description ?? null,
      pillar: b.pillar ?? null,
      price_cents: b.price_cents ?? null,
      discount_code: b.discount_code ?? null,
      url: b.url ?? null,
      title_es: b.title_es ?? b.title,
      description_es: b.description_es ?? b.description ?? null,
      hero_image_key: b.hero_image_key ?? null,
      hero_image_alt: b.hero_image_alt ?? null,
      characteristics: b.characteristics ?? [],
      measurements: b.measurements ?? null,
      care_instructions: b.care_instructions ?? null,
      shipping_returns_policy: b.shipping_returns_policy ?? null,
      why_we_made_it: b.why_we_made_it ?? null,
      seo_title: b.seo_title ?? null,
      seo_description: b.seo_description ?? null,
      claims_reviewed: b.claims_reviewed ?? false,
      status: b.status ?? "draft",
      sort: 0,
    })
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function updateBundleAction(id: string, patch: unknown) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(id);
  const b = BundlePatchSchema.parse(patch);
  const { data, error } = await supabase
    .from("bundles")
    .update(b)
    .eq("id", bundleId)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function addBundleItemAction(bundleIdRaw: string, productIdRaw: string, sortRaw: number) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(bundleIdRaw);
  const productId = UuidSchema.parse(productIdRaw);
  const sort = z.number().int().min(0).max(1000).parse(sortRaw);
  const { data, error } = await supabase
    .from("bundle_items")
    .insert({ bundle_id: bundleId, product_id: productId, quantity: 1, sort })
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function updateBundleItemQuantityAction(
  bundleIdRaw: string,
  productIdRaw: string,
  quantityRaw: number
) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(bundleIdRaw);
  const productId = UuidSchema.parse(productIdRaw);
  const quantity = z.number().int().min(1).max(100).parse(quantityRaw);
  const { error } = await supabase
    .from("bundle_items")
    .update({ quantity })
    .eq("bundle_id", bundleId)
    .eq("product_id", productId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function reorderBundleItemsAction(
  bundleIdRaw: string,
  itemsRaw: { product_id: string; sort: number }[]
) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(bundleIdRaw);
  const items = z
    .array(
      z
        .object({
          product_id: UuidSchema,
          sort: z.number().int().min(0).max(1000),
        })
        .strict()
    )
    .max(100)
    .parse(itemsRaw);

  await Promise.all(
    items.map((item) =>
      supabase
        .from("bundle_items")
        .update({ sort: item.sort })
        .eq("bundle_id", bundleId)
        .eq("product_id", item.product_id)
    )
  );
  return { ok: true };
}

export async function removeBundleItemAction(bundleIdRaw: string, productIdRaw: string) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(bundleIdRaw);
  const productId = UuidSchema.parse(productIdRaw);
  const { error } = await supabase
    .from("bundle_items")
    .delete()
    .eq("bundle_id", bundleId)
    .eq("product_id", productId);
  if (error) return { error: error.message };
  return { ok: true };
}

export async function setBundleTagWeightAction(
  bundleIdRaw: string,
  tagSlugRaw: string,
  weightRaw: number
) {
  const { supabase } = await requireEditor();
  const bundleId = UuidSchema.parse(bundleIdRaw);
  const tagSlug = SlugSchema.parse(tagSlugRaw);
  const weight = z.number().int().min(0).max(100).parse(weightRaw);
  if (weight <= 0) {
    const { error } = await supabase
      .from("bundle_tag_weights")
      .delete()
      .eq("bundle_id", bundleId)
      .eq("tag_slug", tagSlug);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("bundle_tag_weights")
      .upsert({ bundle_id: bundleId, tag_slug: tagSlug, weight }, { onConflict: "bundle_id,tag_slug" });
    if (error) return { error: error.message };
  }
  return { ok: true };
}

// ========== PARTNERS ==========
const PartnerPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    website: safeHttpUrl.nullable().optional(),
    status: z.enum(["active", "paused", "archived"]).optional(),
    logo_key: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export async function updatePartnerAction(id: string, patch: unknown) {
  const { supabase } = await requireEditor();
  const partnerId = UuidSchema.parse(id);
  const p = PartnerPatchSchema.parse(patch);
  const { data, error } = await supabase
    .from("partners")
    .update(p)
    .eq("id", partnerId)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

const PartnerDealSchema = z
  .object({
    contact_name: z.string().trim().max(100).nullable().optional(),
    contact_email: z.string().trim().toLowerCase().max(254).email().nullable().optional(),
    commission_type: z.enum(["percent", "flat_cents", "affiliate_only"]).optional(),
    commission_value: z.number().min(0).max(10_000_000).nullable().optional(),
    affiliate_network: z.string().trim().max(120).nullable().optional(),
    affiliate_base_url: safeHttpUrl.nullable().optional(),
    contract_url: safeHttpUrl.nullable().optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
  })
  .strict();

export async function upsertPartnerDealAction(partnerIdRaw: string, dealRaw: unknown) {
  const { supabase } = await requireEditor();
  const partnerId = UuidSchema.parse(partnerIdRaw);
  const d = PartnerDealSchema.parse(dealRaw);
  const { error } = await supabase
    .from("partner_deals")
    .upsert({ partner_id: partnerId, ...d }, { onConflict: "partner_id" });
  if (error) return { error: error.message };
  return { ok: true };
}

// ========== PILLARS & TAGS ==========
const PillarPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    title_es: z.string().trim().max(120).nullable(),
    description: z.string().trim().max(1000).nullable(),
    description_es: z.string().trim().max(1000).nullable(),
    icon: z.string().trim().max(60).nullable(),
  })
  .strict();

export async function updatePillarAction(slugRaw: string, patchRaw: unknown) {
  const { supabase } = await requireEditor();
  const slug = SlugSchema.parse(slugRaw);
  const patch = PillarPatchSchema.parse(patchRaw);
  const { data, error } = await supabase
    .from("pillars")
    .update(patch)
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function reorderPillarsAction(itemsRaw: { slug: string; sort: number }[]) {
  const { supabase } = await requireEditor();
  const items = z
    .array(z.object({ slug: SlugSchema, sort: z.number().int().min(1).max(100) }).strict())
    .max(50)
    .parse(itemsRaw);
  await Promise.all(
    items.map((p) => supabase.from("pillars").update({ sort: p.sort }).eq("slug", p.slug))
  );
  return { ok: true };
}

const TagCreateSchema = z
  .object({
    slug: SlugSchema,
    label: z.string().trim().min(1).max(120),
    pillar: SlugSchema,
    sort: z.number().int().min(1).max(1000),
  })
  .strict();

const TagPatchSchema = z
  .object({
    label: z.string().trim().min(1).max(120).optional(),
    label_es: z.string().trim().max(120).nullable().optional(),
    pillar: SlugSchema.optional(),
    active: z.boolean().optional(),
    sort: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export async function createTagAction(input: unknown) {
  const { supabase } = await requireEditor();
  const t = TagCreateSchema.parse(input);
  const { data, error } = await supabase.from("trigger_tags").insert(t).select("*").single();
  if (error) return { error: error.message };
  return { data };
}

export async function updateTagAction(slugRaw: string, patchRaw: unknown) {
  const { supabase } = await requireEditor();
  const slug = SlugSchema.parse(slugRaw);
  const patch = TagPatchSchema.parse(patchRaw);
  const { data, error } = await supabase
    .from("trigger_tags")
    .update(patch)
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

// ========== TEAM (OWNER ONLY) ==========
export async function addAdminAction(userIdRaw: string, roleRaw: unknown) {
  const { supabase } = await requireOwner();
  const user_id = UuidSchema.parse(userIdRaw.trim());
  const role = z.enum(["owner", "editor", "reviewer"]).parse(roleRaw);
  const { data, error } = await supabase
    .from("admins")
    .insert({ user_id, role })
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

async function isLastOwner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  targetUserId: string
): Promise<boolean> {
  const { data: target } = await supabase
    .from("admins")
    .select("role")
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (target?.role !== "owner") return false;
  const { count } = await supabase
    .from("admins")
    .select("user_id", { count: "exact", head: true })
    .eq("role", "owner");
  return (count ?? 0) <= 1;
}

export async function updateAdminRoleAction(userIdRaw: string, roleRaw: unknown) {
  const { supabase, user } = await requireOwner();
  const userId = UuidSchema.parse(userIdRaw);
  const role = z.enum(["owner", "editor", "reviewer"]).parse(roleRaw);
  if (userId === user.id) {
    return { error: "You cannot change your own role." };
  }
  if (role !== "owner" && (await isLastOwner(supabase, userId))) {
    return { error: "Cannot demote the last owner." };
  }
  const { data, error } = await supabase
    .from("admins")
    .update({ role })
    .eq("user_id", userId)
    .select("*")
    .single();
  if (error) return { error: error.message };
  return { data };
}

export async function removeAdminAction(userIdRaw: string) {
  const { supabase, user } = await requireOwner();
  const userId = UuidSchema.parse(userIdRaw);
  if (userId === user.id) {
    return { error: "You cannot remove yourself." };
  }
  if (await isLastOwner(supabase, userId)) {
    return { error: "Cannot remove the last owner." };
  }
  const { error } = await supabase.from("admins").delete().eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}
