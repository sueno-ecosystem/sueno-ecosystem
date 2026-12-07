"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@galene/shared";

const UuidSchema = z.string().uuid();
const SlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers, and hyphens only");

const safeHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be a valid https:// URL");

const safeHrefUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
    } catch {
      return false;
    }
  }, "Only http, https, or mailto links are allowed");

const safePostImageKey = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) =>
      v === "" ||
      (!v.includes("..") &&
        /^posts\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|gif|heic)$/i.test(v)),
    "Invalid post image key"
  );

// Structured JSON rich-text blocks per docs/security.md §3.2 (zero raw HTML)
const LeafRichTextBlockSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("paragraph"),
      text: z.string().trim().max(4000),
    })
    .strict(),
  z
    .object({
      type: z.literal("heading"),
      level: z.union([z.literal(2), z.literal(3)]),
      text: z.string().trim().max(300),
    })
    .strict(),
  z
    .object({
      type: z.literal("quote"),
      text: z.string().trim().max(2000),
    })
    .strict(),
  z
    .object({
      type: z.literal("list"),
      items: z.array(z.string().trim().min(1).max(500)).max(50),
    })
    .strict(),
  z
    .object({
      type: z.literal("link"),
      label: z.string().trim().min(1).max(200),
      href: safeHrefUrl,
    })
    .strict(),
  z
    .object({
      type: z.literal("image"),
      key: safePostImageKey,
      alt: z.string().trim().max(200).optional(),
      caption: z.string().trim().max(400).optional(),
    })
    .strict(),
]);

const ColumnsRichTextBlockSchema = z
  .object({
    type: z.literal("columns"),
    layout: z.enum(["50-50", "60-40", "40-60", "3-col"]),
    columns: z.array(z.array(LeafRichTextBlockSchema).max(20)).min(2).max(3),
  })
  .strict();

const RichTextBlockSchema = z.union([LeafRichTextBlockSchema, ColumnsRichTextBlockSchema]);

const RichTextBodySchema = z.array(RichTextBlockSchema).max(200);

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

// ========== 2B: POSTS ==========

const CreatePostSchema = z
  .object({
    type: z.enum(["article", "episode", "video"]),
    title: z.string().trim().min(1).max(200),
    slug: SlugSchema,
    title_es: z.string().trim().max(200).nullable().optional(),
    excerpt: z.string().trim().max(600).nullable().optional(),
    excerpt_es: z.string().trim().max(600).nullable().optional(),
    body: RichTextBodySchema.optional(),
    body_es: RichTextBodySchema.nullable().optional(),
    cover_key: z
      .string()
      .trim()
      .max(300)
      .regex(/^posts\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/, "Invalid cover key")
      .nullable()
      .optional(),
    pillar: z.string().trim().min(1).max(60).nullable().optional(),
    access: z.enum(["free", "members"]).optional(),
    status: z.enum(["draft", "scheduled", "published"]).optional(),
    published_at: z.string().datetime({ offset: true }).nullable().optional(),
    pinned_this_week: z.boolean().optional(),
    seo_title: z.string().trim().max(160).nullable().optional(),
    seo_description: z.string().trim().max(320).nullable().optional(),
    video_id: UuidSchema.nullable().optional(),
    episode_number: z.number().int().positive().max(100_000).nullable().optional(),
    duration_seconds: z.number().int().positive().max(86_400).nullable().optional(),
    youtube_url: safeHttpsUrl.nullable().optional(),
    apple_podcasts_url: safeHttpsUrl.nullable().optional(),
    spotify_url: safeHttpsUrl.nullable().optional(),
  })
  .strict();

export async function createPostAction(input: unknown) {
  const { supabase, user } = await requireEditor();
  const parsed = CreatePostSchema.safeParse(input);
  if (!parsed.success) return { error: "Revisa los campos de la publicación." };

  const { body, body_es, ...p } = parsed.data;
  const insertRow = {
    type: p.type,
    title: p.title,
    slug: p.slug,
    title_es: p.title_es ?? null,
    excerpt: p.excerpt ?? null,
    excerpt_es: p.excerpt_es ?? null,
    body: (body ?? []) as unknown as NonNullable<Json>,
    body_es: (body_es ?? null) as unknown as Json | null,
    cover_key: p.cover_key ?? null,
    pillar: p.pillar ?? null,
    access: p.access ?? "free",
    status: p.status ?? "draft",
    published_at: p.published_at ?? null,
    pinned_this_week: p.pinned_this_week ?? false,
    seo_title: p.seo_title ?? null,
    seo_description: p.seo_description ?? null,
    video_id: p.video_id ?? null,
    episode_number: p.episode_number ?? null,
    duration_seconds: p.duration_seconds ?? null,
    youtube_url: p.youtube_url ?? null,
    apple_podcasts_url: p.apple_podcasts_url ?? null,
    spotify_url: p.spotify_url ?? null,
    created_by: user.id,
    updated_by: user.id,
  };

  let res = await supabase.from("posts").insert(insertRow).select("*").single();
  // If auto-generated slug collides, append a short unique suffix automatically.
  if (res.error?.code === "23505") {
    const suffix = Math.random().toString(36).slice(2, 6);
    const uniqueSlug = `${p.slug.slice(0, 114)}-${suffix}`;
    res = await supabase
      .from("posts")
      .insert({ ...insertRow, slug: uniqueSlug })
      .select("*")
      .single();
  }

  if (res.error) return { error: res.error.message };
  return { data: res.data };
}

const UpdatePostSchema = z
  .object({
    type: z.enum(["article", "episode", "video"]).optional(),
    slug: SlugSchema.optional(),
    title: z.string().trim().min(1).max(200).optional(),
    title_es: z.string().trim().max(200).nullable().optional(),
    excerpt: z.string().trim().max(600).nullable().optional(),
    excerpt_es: z.string().trim().max(600).nullable().optional(),
    body: RichTextBodySchema.optional(),
    body_es: RichTextBodySchema.nullable().optional(),
    cover_key: z
      .string()
      .trim()
      .max(300)
      .regex(/^posts\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/, "Invalid cover key")
      .nullable()
      .optional(),
    pillar: z.string().trim().min(1).max(60).nullable().optional(),
    access: z.enum(["free", "members"]).optional(),
    status: z.enum(["draft", "scheduled", "published", "archived"]).optional(),
    published_at: z.string().datetime({ offset: true }).nullable().optional(),
    pinned_this_week: z.boolean().optional(),
    needs_medical_review: z.boolean().optional(),
    seo_title: z.string().trim().max(160).nullable().optional(),
    seo_description: z.string().trim().max(320).nullable().optional(),
    video_id: UuidSchema.nullable().optional(),
    episode_number: z.number().int().positive().max(100_000).nullable().optional(),
    duration_seconds: z.number().int().positive().max(86_400).nullable().optional(),
    media_key: z.string().trim().max(300).nullable().optional(),
    youtube_url: safeHttpsUrl.nullable().optional(),
    apple_podcasts_url: safeHttpsUrl.nullable().optional(),
    spotify_url: safeHttpsUrl.nullable().optional(),
  })
  .strict();

export async function updatePostAction(idRaw: string, patch: unknown) {
  const { supabase, user } = await requireEditor();
  const postId = UuidSchema.parse(idRaw);
  const parsed = UpdatePostSchema.safeParse(patch);
  if (!parsed.success) return { error: "Invalid post update payload." };

  const { body, body_es, ...rest } = parsed.data;
  const updateObj = {
    ...rest,
    ...(body !== undefined ? { body: body as unknown as NonNullable<Json> } : {}),
    ...(body_es !== undefined ? { body_es: body_es as unknown as Json | null } : {}),
    updated_by: user.id,
  };

  const { data, error } = await supabase
    .from("posts")
    .update(updateObj)
    .eq("id", postId)
    .select("*")
    .single();

  if (error) return { error: error.message };
  return { data };
}

export async function approvePostAction(idRaw: string) {
  const { supabase } = await requireReviewerOrOwner();
  const postId = UuidSchema.parse(idRaw);
  const { error } = await supabase.rpc("approve_post", { p_post: postId });
  if (error) return { error: error.message };
  const { data } = await supabase.from("posts").select("*").eq("id", postId).single();
  return { data };
}

export async function deletePostAction(idRaw: string) {
  const { supabase } = await requireOwner();
  const postId = UuidSchema.parse(idRaw);
  const { error } = await supabase.from("posts").delete().eq("id", postId);
  if (error) return { error: error.message };
  return { ok: true };
}

// ========== UNIFIED COMPOSER: INLINE VIDEO HELPERS ==========

const EnsureInlineVideoSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    pillar: z.string().trim().min(1).max(60),
    access: z.enum(["free", "members"]).optional(),
  })
  .strict();

export async function ensureInlineVideoDraftAction(input: unknown) {
  const { supabase } = await requireEditor();
  const parsed = EnsureInlineVideoSchema.safeParse(input);
  if (!parsed.success) return { error: "Falta título o tema para preparar el video." };

  const base = parsed.data.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "video";
  const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;

  const { data, error } = await supabase
    .from("videos")
    .insert({
      title: parsed.data.title,
      title_es: parsed.data.title,
      slug,
      pillar: parsed.data.pillar,
      access: parsed.data.access ?? "free",
      status: "draft",
    })
    .select("id, video_key, poster_key, duration_seconds, access")
    .single();

  if (error || !data) return { error: error?.message ?? "No se pudo preparar el video." };
  return { data };
}

const SyncInlineVideoSchema = z
  .object({
    videoId: UuidSchema,
    title: z.string().trim().min(1).max(200).optional(),
    title_es: z.string().trim().max(200).nullable().optional(),
    summary: z.string().trim().max(2000).nullable().optional(),
    summary_es: z.string().trim().max(2000).nullable().optional(),
    pillar: z.string().trim().min(1).max(60).optional(),
    video_key: z.string().trim().max(300).nullable().optional(),
    poster_key: z.string().trim().max(300).nullable().optional(),
    duration_seconds: z.number().int().positive().max(86_400).nullable().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    series_id: UuidSchema.nullable().optional(),
  })
  .strict();

export async function syncInlineVideoAction(input: unknown) {
  const { supabase } = await requireEditor();
  const parsed = SyncInlineVideoSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos de video inválidos." };

  const { videoId, series_id, ...fields } = parsed.data;
  const patch: Database["public"]["Tables"]["videos"]["Update"] = {};
  if (fields.title !== undefined) patch.title = fields.title;
  if (fields.title_es !== undefined) patch.title_es = fields.title_es;
  if (fields.summary !== undefined) patch.summary = fields.summary;
  if (fields.summary_es !== undefined) patch.summary_es = fields.summary_es;
  if (fields.pillar !== undefined) patch.pillar = fields.pillar;
  if (fields.video_key !== undefined) patch.video_key = fields.video_key;
  if (fields.poster_key !== undefined) patch.poster_key = fields.poster_key;
  if (fields.duration_seconds !== undefined) patch.duration_seconds = fields.duration_seconds;
  if (fields.status !== undefined) patch.status = fields.status;

  if (Object.keys(patch).length > 0) {
    const { error } = await supabase.from("videos").update(patch).eq("id", videoId);
    if (error) return { error: error.message };
  }

  if (series_id !== undefined) {
    await supabase.from("series_items").delete().eq("video_id", videoId);
    if (series_id) {
      const { data: existing } = await supabase
        .from("series_items")
        .select("position")
        .eq("series_id", series_id)
        .order("position", { ascending: false })
        .limit(1);
      const nextPos = (existing?.[0]?.position ?? -1) + 1;
      await supabase
        .from("series_items")
        .insert({ series_id, video_id: videoId, position: nextPos });
    }
  }

  return { ok: true };
}

// ========== 2C: COMMENTS MODERATION & BANS ==========

const ModerateCommentSchema = z
  .object({
    commentId: UuidSchema,
    status: z.enum(["visible", "hidden", "removed"]),
  })
  .strict();

export async function moderateCommentAction(input: unknown) {
  const { supabase } = await requireEditor();
  const parsed = ModerateCommentSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid moderation request." };

  const { data, error } = await supabase
    .from("comments")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.commentId)
    .select("*")
    .single();

  if (error) return { error: error.message };
  return { data };
}

const OfficialReplySchema = z
  .object({
    postId: UuidSchema,
    parentId: UuidSchema.nullable().optional(),
    body: z.string().trim().min(1).max(1000),
  })
  .strict();

export async function postOfficialReplyAction(input: unknown) {
  const { supabase, user } = await requireEditor();
  const parsed = OfficialReplySchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid reply." };

  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: parsed.data.postId,
      parent_id: parsed.data.parentId ?? null,
      user_id: user.id,
      body: parsed.data.body,
      is_official_reply: true,
      status: "visible",
    })
    .select("*")
    .single();

  if (error) return { error: error.message };
  return { data };
}

export async function resolveReportAction(reportIdRaw: string) {
  const { supabase, user } = await requireEditor();
  const reportId = UuidSchema.parse(reportIdRaw);
  const { error } = await supabase
    .from("comment_reports")
    .update({ resolved_at: new Date().toISOString(), resolved_by: user.id })
    .eq("id", reportId);
  if (error) return { error: error.message };
  return { ok: true };
}

const BanUserSchema = z
  .object({
    userId: UuidSchema,
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export async function banCommentUserAction(input: unknown) {
  const { supabase, user } = await requireEditor();
  const parsed = BanUserSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid ban request." };

  const { error } = await supabase.from("comment_bans").upsert(
    {
      user_id: parsed.data.userId,
      reason: parsed.data.reason || null,
      banned_by: user.id,
    },
    { onConflict: "user_id" }
  );
  if (error) return { error: error.message };
  return { ok: true };
}

export async function unbanCommentUserAction(userIdRaw: string) {
  const { supabase } = await requireEditor();
  const userId = UuidSchema.parse(userIdRaw);
  const { error } = await supabase.from("comment_bans").delete().eq("user_id", userId);
  if (error) return { error: error.message };
  return { ok: true };
}

// ========== APP SETTINGS (OWNER-ONLY KILL SWITCH) ==========

export async function setCommentsEnabledAction(enabled: boolean) {
  const { supabase, user } = await requireOwner();
  const val = z.boolean().parse(enabled);
  const { error } = await supabase
    .from("app_settings")
    .upsert(
      {
        key: "comments_enabled",
        value: val,
        is_public: true,
        updated_by: user.id,
      },
      { onConflict: "key" }
    );
  if (error) return { error: error.message };
  return { ok: true, enabled: val };
}
