import { z } from "zod";
import { NextResponse } from "next/server";
import type { Database, Json } from "@galene/shared";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  createServiceClient,
  isServiceRoleConfigured,
  logAdminAudit,
} from "@/lib/supabase/service";
import {
  getAdminStripe,
  getAdminStripeLivemode,
  isAdminStripeConfigured,
  stripeIdempotencyKey,
} from "@/lib/stripe";
import { syncStripeProductImages } from "@/lib/store-products-api";
import { setVariantStripePrice } from "@/lib/store-variant-stripe";
import { emailBlocksToPlainText, type EmailBlock } from "@/lib/email-blocks";
import { slugify } from "@/lib/format";
import { getSiteUrl } from "@/lib/site";
import {
  AiSecurityError,
  allowlistGaleneUrl,
  assertAiPostRequest,
  assertSafeAiOutput,
  containsUnsafeMedicalDirective,
  enforceAiQuota,
  readBoundedJson,
} from "@/lib/ai/security";
import {
  NewsletterDraftSchema,
  PostDraftSchema,
  ProductDraftSchema,
  SeoDraftSchema,
  TestimonialDraftSchema,
} from "@/lib/ai/workflows";

const MAX_BODY_BYTES = 25_600;
const NO_STORE = { "Cache-Control": "private, no-store" };

const ApplyRequestSchema = z.discriminatedUnion("workflow", [
  z.object({ workflow: z.literal("product"), draft: ProductDraftSchema }).strict(),
  z.object({ workflow: z.literal("post"), draft: PostDraftSchema }).strict(),
  z.object({ workflow: z.literal("newsletter"), draft: NewsletterDraftSchema }).strict(),
  z.object({ workflow: z.literal("testimonial"), draft: TestimonialDraftSchema }).strict(),
  z.object({ workflow: z.literal("seo"), draft: SeoDraftSchema }).strict(),
]);

function uniqueSlug(rawTitle: string): string {
  const base = slugify(rawTitle) || "galene";
  const suffix = crypto.randomUUID().slice(0, 4);
  return `${base.slice(0, 80)}-${suffix}`;
}

function cartesian<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [];
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((prev) => curr.map((item) => [...prev, item])),
    [[]]
  );
}

export async function POST(req: Request) {
  try {
    assertAiPostRequest(req, MAX_BODY_BYTES);

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Supabase no está configurado." },
        { status: 503, headers: NO_STORE }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const { data: canEdit } = await supabase.rpc("can_edit");
    if (!canEdit) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }

    const json = await readBoundedJson(req, MAX_BODY_BYTES);

    const parsed = ApplyRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "El borrador no cumple con el formato requerido." },
        { status: 400, headers: NO_STORE }
      );
    }

    assertSafeAiOutput(parsed.data.draft);
    if (containsUnsafeMedicalDirective(parsed.data.draft)) {
      return NextResponse.json(
        { error: "El borrador contiene indicaciones médicas no permitidas." },
        { status: 422, headers: NO_STORE }
      );
    }

    await enforceAiQuota(supabase, "apply", {
      perMinute: 20,
      dailyPerUser: 150,
      dailyGlobal: 400,
    });

    const payload = parsed.data;

  // 1. PRODUCT DRAFT
  if (payload.workflow === "product") {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: "Falta SUPABASE_SERVICE_ROLE_KEY para crear borradores de productos." },
        { status: 503, headers: NO_STORE }
      );
    }

    const service = createServiceClient();
    const livemode = getAdminStripeLivemode();
    const d = payload.draft;

    const { data: maxSortRow } = await service
      .from("store_products")
      .select("sort")
      .eq("livemode", livemode)
      .order("sort", { ascending: false })
      .limit(1)
      .maybeSingle();

    const slug = uniqueSlug(d.name);
    const { data: created, error: insertErr } = await service
      .from("store_products")
      .insert({
        slug,
        name: d.name,
        description: d.description,
        type: "physical",
        status: "draft",
        sort: (maxSortRow?.sort ?? -1) + 1,
        seo_title: d.seo_title,
        seo_description: d.seo_description,
        measurements: d.measurements || null,
        characteristics: d.characteristics as unknown as NonNullable<Json>,
        shipping_returns_policy: d.shipping_returns_policy || null,
        care_instructions: d.care_instructions || null,
        why_we_made_it: d.why_we_made_it || null,
        requires_shipping: true,
        stock: d.stock ?? null,
        weight_grams: d.weight_grams ?? null,
        livemode,
        updated_by: user.id,
      })
      .select("id, name")
      .single();

    if (insertErr || !created) {
      return NextResponse.json(
        { error: "No se pudo crear el borrador del producto." },
        { status: 500, headers: NO_STORE }
      );
    }

    let stripeProductId: string | null = null;
    let effectiveLivemode = livemode;

    if (isAdminStripeConfigured()) {
      try {
        const stripe = getAdminStripe();
        const stripeProduct = await stripe.products.create(
          {
            name: d.name,
            description: d.description,
            active: false,
            metadata: {
              galene_managed: "true",
              galene_product_id: created.id,
              galene_slug: slug,
              galene_type: "physical",
            },
          },
          { idempotencyKey: stripeIdempotencyKey("prod-create", [created.id]) }
        );
        stripeProductId = stripeProduct.id;
        effectiveLivemode = Boolean(stripeProduct.livemode);
        await service
          .from("store_products")
          .update({
            stripe_product_id: stripeProductId,
            livemode: effectiveLivemode,
            updated_by: user.id,
          })
          .eq("id", created.id);
      } catch {
        // Non-blocking: draft exists in Supabase even if Stripe key isn't connected yet.
      }
    }

    // 1b. Attach uploaded product photos (always products/... R2 keys)
    const productImages = (d.images ?? [])
      .filter((img) => img.r2_key.startsWith("products/"))
      .slice(0, 8);
    if (productImages.length > 0) {
      const { data: insertedImgs } = await service
        .from("store_product_images")
        .insert(
          productImages.map((img, idx) => ({
            product_id: created.id,
            r2_key: img.r2_key,
            alt: img.alt?.trim() || d.name,
            sort: idx,
          }))
        )
        .select("id");

      if (insertedImgs && insertedImgs.length > 0 && stripeProductId) {
        try {
          await syncStripeProductImages(created.id, stripeProductId, insertedImgs[0]!.id);
        } catch {
          // Non-blocking: images are saved in Supabase regardless of Stripe sync.
        }
      }
    }

    // 1c. Create options & variants (or Default variant so StoreProductEditor works immediately)
    const validOptions = (d.options ?? [])
      .map((opt) => ({
        name: opt.name.trim(),
        values: opt.values.map((v) => v.trim()).filter(Boolean),
      }))
      .filter((opt) => opt.name && opt.values.length > 0);
    const combosCount = validOptions.reduce((acc, opt) => acc * opt.values.length, 1);

    const createdVariants: Array<Database["public"]["Tables"]["store_product_variants"]["Row"]> = [];
    const trackInventory = d.stock !== null && d.stock !== undefined;
    const initialStock = d.stock ?? 0;

    if (validOptions.length > 0 && combosCount <= 30) {
      const optionValueGroups: Array<Array<{ id: string; value: string }>> = [];
      for (let i = 0; i < validOptions.length; i++) {
        const opt = validOptions[i]!;
        const { data: optRow } = await service
          .from("store_product_options")
          .insert({ product_id: created.id, name: opt.name, position: i + 1 })
          .select("id")
          .single();
        if (!optRow) continue;

        const { data: valRows } = await service
          .from("store_product_option_values")
          .insert(
            opt.values.map((value, idx) => ({
              option_id: optRow.id,
              value,
              position: idx,
              swatch_hex: null,
            }))
          )
          .select("id, value")
          .order("position", { ascending: true });
        if (valRows && valRows.length > 0) {
          optionValueGroups.push(valRows);
        }
      }

      const combos = cartesian(optionValueGroups);
      for (let idx = 0; idx < combos.length; idx++) {
        const combo = combos[idx]!;
        const title = combo.map((c) => c.value).join(" / ");
        const { data: vRow } = await service
          .from("store_product_variants")
          .insert({
            product_id: created.id,
            title,
            is_default: false,
            stock: initialStock,
            track_inventory: trackInventory,
            allow_backorder: false,
            low_stock_threshold: 5,
            active: true,
            position: idx,
            livemode: effectiveLivemode,
          })
          .select("*")
          .single();
        if (vRow) {
          createdVariants.push(vRow);
          await service.from("store_product_variant_values").insert(
            combo.map((c) => ({
              variant_id: vRow.id,
              option_value_id: c.id,
            }))
          );
        }
      }
    }

    if (createdVariants.length === 0) {
      const { data: defaultVariant } = await service
        .from("store_product_variants")
        .insert({
          product_id: created.id,
          title: "Default",
          is_default: true,
          stock: initialStock,
          track_inventory: trackInventory,
          allow_backorder: false,
          low_stock_threshold: 5,
          active: true,
          position: 0,
          stripe_product_id: stripeProductId,
          livemode: effectiveLivemode,
        })
        .select("*")
        .single();
      if (defaultVariant) createdVariants.push(defaultVariant);
    }

    // 1d. Optional owner-only initial price (non-blocking)
    if (d.price && isAdminStripeConfigured() && createdVariants.length > 0) {
      const { data: role } = await supabase.rpc("admin_role");
      if (role === "owner") {
        try {
          const stripe = getAdminStripe();
          const productMini = {
            id: created.id,
            name: d.name,
            description: d.description,
            type: "physical",
            status: "draft",
            livemode: effectiveLivemode,
          };
          for (const v of createdVariants) {
            await setVariantStripePrice({
              stripe,
              service,
              actorId: user.id,
              product: productMini,
              variant: v,
              amount: d.price.amount_minor,
              currency: d.price.currency,
              interval: null,
            });
          }
        } catch {
          // Non-blocking: draft, photos, and variants remain saved even if price sync fails.
        }
      }
    }

    await logAdminAudit({
      actor: user.id,
      tableName: "store_products",
      rowId: created.id,
      action: "ai_draft_created",
      newData: {
        name: d.name,
        slug,
        imageCount: productImages.length,
        variantCount: createdVariants.length,
      } as unknown as Json,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "draft",
        id: created.id,
        label: `Borrador "${created.name}" creado.`,
        redirectTo: `/products/${created.id}`,
      },
      { status: 201, headers: NO_STORE }
    );
  }

  // 2. POST DRAFT
  if (payload.workflow === "post") {
    const d = payload.draft;
    const { data: pillars } = await supabase
      .from("pillars")
      .select("slug")
      .order("sort", { ascending: true });

    const validPillars = new Set((pillars ?? []).map((p) => p.slug));
    const resolvedPillar = validPillars.has(d.pillar)
      ? d.pillar
      : (pillars?.[0]?.slug ?? "calma");

    const coverKey = d.cover_key && d.cover_key.startsWith("posts/") ? d.cover_key : null;

    const { data: created, error } = await supabase
      .from("posts")
      .insert({
        slug: uniqueSlug(d.title_es),
        type: d.post_type,
        cover_key: coverKey,
        title: d.title_en,
        title_es: d.title_es,
        excerpt: d.excerpt_en,
        excerpt_es: d.excerpt_es,
        body: d.body_en as unknown as NonNullable<Json>,
        body_es: d.body_es as unknown as NonNullable<Json>,
        seo_title: d.seo_title,
        seo_description: d.seo_description,
        pillar: resolvedPillar,
        access: "free",
        status: "draft",
        created_by: user.id,
        updated_by: user.id,
      })
      .select("id, title_es")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: "No se pudo crear el borrador de la publicación." },
        { status: 500, headers: NO_STORE }
      );
    }

    if (isServiceRoleConfigured()) {
      await logAdminAudit({
        actor: user.id,
        tableName: "posts",
        rowId: created.id,
        action: "ai_draft_created",
        newData: { title_es: created.title_es || d.title_es, pillar: resolvedPillar } as unknown as Json,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        status: "draft",
        id: created.id,
        label: `Borrador "${created.title_es || d.title_es}" creado.`,
        redirectTo: `/posts/${created.id}`,
      },
      { status: 201, headers: NO_STORE }
    );
  }

  // 3. NEWSLETTER DRAFT
  if (payload.workflow === "newsletter") {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json(
        { error: "Falta SUPABASE_SERVICE_ROLE_KEY para guardar el borrador de newsletter." },
        { status: 503, headers: NO_STORE }
      );
    }

    const service = createServiceClient();
    const fallbackUrl = `${getSiteUrl()}/comunidad`;
    const safeBlocks: EmailBlock[] = payload.draft.blocks.map((b) =>
      b.type === "button"
        ? { ...b, url: allowlistGaleneUrl(b.url, fallbackUrl) }
        : b
    );
    const plainBody = emailBlocksToPlainText(safeBlocks);

    const { data: existing } = await service
      .from("app_settings")
      .select("value")
      .eq("key", "email_templates")
      .maybeSingle();

    const prevMap =
      existing?.value && typeof existing.value === "object" && !Array.isArray(existing.value)
        ? (existing.value as Record<string, unknown>)
        : {};

    const nextValue = {
      ...prevMap,
      waitlist: {
        subject: payload.draft.subject,
        body: plainBody,
        blocks: safeBlocks,
      },
    };

    const { error } = await service.from("app_settings").upsert(
      {
        key: "email_templates",
        value: nextValue as unknown as NonNullable<Json>,
        updated_by: user.id,
      },
      { onConflict: "key" }
    );

    if (error) {
      return NextResponse.json(
        { error: "No se pudo guardar el borrador del newsletter." },
        { status: 500, headers: NO_STORE }
      );
    }

    await logAdminAudit({
      actor: user.id,
      tableName: "app_settings",
      rowId: "email_templates",
      action: "ai_draft_created",
      newData: { subject: payload.draft.subject } as unknown as Json,
    });

    return NextResponse.json(
      {
        ok: true,
        status: "draft",
        label: "Borrador de newsletter guardado.",
        redirectTo: "/newsletter",
      },
      { status: 201, headers: NO_STORE }
    );
  }

  // 4. TESTIMONIAL DRAFT
  if (payload.workflow === "testimonial") {
    const d = payload.draft;
    const { data: lastRow } = await supabase
      .from("testimonials")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();

    const testimonialImageKey =
      d.image_key && d.image_key.startsWith("testimonials/") ? d.image_key : null;

    const nextPosition = (lastRow?.position ?? -1) + 1;
    const { data: created, error } = await supabase
      .from("testimonials")
      .insert({
        name: d.name,
        quote_es: d.quote_es,
        quote_en: d.quote_en,
        context_es: d.context_es,
        context_en: d.context_en,
        tone: d.tone,
        image_key: testimonialImageKey,
        status: "draft",
        position: nextPosition,
        updated_by: user.id,
      })
      .select("id, name")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: "No se pudo guardar el testimonio." },
        { status: 500, headers: NO_STORE }
      );
    }

    if (isServiceRoleConfigured()) {
      await logAdminAudit({
        actor: user.id,
        tableName: "testimonials",
        rowId: created.id,
        action: "ai_draft_created",
        newData: { name: created.name, tone: d.tone } as unknown as Json,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        status: "draft",
        id: created.id,
        label: `Borrador de testimonio de ${created.name} guardado.`,
        redirectTo: "/testimonials",
      },
      { status: 201, headers: NO_STORE }
    );
  }

  // 5. SITE SEO DRAFTS (ES + EN)
  const { es, en, og_image_key } = payload.draft;
  const validOgKey = og_image_key && og_image_key.startsWith("site/og/") ? og_image_key : null;
  const { data: existingRows } = await supabase
    .from("site_content")
    .select("locale, draft_value")
    .eq("key", "site.seo");

  const prevByLocale = new Map<string, Record<string, unknown>>();
  for (const row of existingRows ?? []) {
    if (row.draft_value && typeof row.draft_value === "object" && !Array.isArray(row.draft_value)) {
      prevByLocale.set(row.locale, row.draft_value as Record<string, unknown>);
    }
  }

  const upsertLocale = async (loc: "es" | "en", vals: typeof es) => {
    const prev = prevByLocale.get(loc) ?? {};
    return supabase.from("site_content").upsert(
      {
        key: "site.seo",
        locale: loc,
        draft_value: {
          ...prev,
          ...vals,
          ...(validOgKey ? { og_image_key: validOgKey } : {}),
        } as unknown as NonNullable<Json>,
      },
      { onConflict: "key,locale" }
    );
  };

  const [esRes, enRes] = await Promise.all([upsertLocale("es", es), upsertLocale("en", en)]);
  if (esRes.error || enRes.error) {
    return NextResponse.json(
      { error: "No se pudo guardar el borrador de SEO." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (isServiceRoleConfigured()) {
    await logAdminAudit({
      actor: user.id,
      tableName: "site_content",
      rowId: "site.seo",
      action: "ai_draft_created",
      newData: { home_title_es: es.home_title, home_title_en: en.home_title } as unknown as Json,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      status: "draft",
      label: "Borradores SEO (ES + EN) guardados.",
      redirectTo: "/pages?section=seo",
    },
    { status: 201, headers: NO_STORE }
  );
  } catch (err) {
    if (err instanceof AiSecurityError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: { ...NO_STORE, ...(err.headers ?? {}) } }
      );
    }
    return NextResponse.json(
      { error: "No se pudo aplicar el borrador." },
      { status: 500, headers: NO_STORE }
    );
  }
}
