import Stripe from "npm:stripe@17";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "ph_distinct_id",
  "distinct_id",
] as const;

const ALLOWED_CURRENCIES = new Set(["usd", "cop"]);
const ALLOWED_INTERVALS = new Set(["month", "year"]);
const ALLOWED_TYPES = new Set(["access", "physical", "subscription"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pickUtm(meta: Stripe.Metadata | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!meta) return out;
  for (const k of UTM_KEYS) {
    const v = meta[k];
    if (typeof v === "string" && v.length > 0) out[k] = v.slice(0, 128);
  }
  return out;
}

function slugifyFallback(name: string, stripeId: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const suffix = stripeId.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(-6) || "item";
  return base ? `${base}-${suffix}` : `product-${suffix}`;
}

async function capturePostHog(
  distinctId: string,
  event: string,
  properties: Record<string, unknown>
): Promise<void> {
  const key = Deno.env.get("POSTHOG_KEY");
  if (!key) return;
  const host = (Deno.env.get("POSTHOG_HOST") || "https://us.i.posthog.com").replace(/\/+$/, "");

  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(properties)) {
    if (k === "email" || k === "name" || k === "shipping") continue;
    safe[k] = v;
  }

  try {
    await fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: distinctId,
        properties: safe,
      }),
    });
  } catch {
    console.error(JSON.stringify({ event: "webhook_posthog_error" }));
  }
}

async function syncStripeProduct(
  supabase: SupabaseClient,
  product: Stripe.Product
): Promise<void> {
  const isManaged = product.metadata?.galene_managed === "true";

  // 1) Check if this Stripe Product represents a variant first.
  const metaVariantId = product.metadata?.galene_variant_id;
  const { data: variantByStripe } = await supabase
    .from("store_product_variants")
    .select("id, product_id")
    .eq("stripe_product_id", product.id)
    .maybeSingle();

  let targetVariant = variantByStripe;
  if (!targetVariant && isManaged && metaVariantId && UUID_RE.test(metaVariantId)) {
    const { data: variantById } = await supabase
      .from("store_product_variants")
      .select("id, product_id")
      .eq("id", metaVariantId)
      .maybeSingle();
    targetVariant = variantById;
  }

  if (targetVariant) {
    const { error: varErr } = await supabase
      .from("store_product_variants")
      .update({
        active: Boolean(product.active),
        stripe_product_id: product.id,
      })
      .eq("id", targetVariant.id);
    if (varErr) throw varErr;
    return;
  }

  const { data: byStripeId } = await supabase
    .from("store_products")
    .select("id, status, stripe_product_id")
    .eq("stripe_product_id", product.id)
    .maybeSingle();

  let existing = byStripeId;
  if (!existing && isManaged && product.metadata?.galene_product_id && UUID_RE.test(product.metadata.galene_product_id)) {
    const { data: byId } = await supabase
      .from("store_products")
      .select("id, status, stripe_product_id")
      .eq("id", product.metadata.galene_product_id)
      .maybeSingle();
    existing = byId;
  }

  if (!existing && !isManaged) {
    return;
  }

  const cleanName = (product.name || "Untitled product").trim().slice(0, 200);
  const cleanDescription =
    typeof product.description === "string" && product.description.trim().length > 0
      ? product.description.trim().slice(0, 4000)
      : null;

  if (existing) {
    const nextStatus = product.active
      ? "active"
      : existing.status === "active"
        ? "archived"
        : existing.status;

    const { error } = await supabase
      .from("store_products")
      .update({
        name: cleanName,
        description: cleanDescription,
        status: nextStatus,
        stripe_product_id: product.id,
        livemode: Boolean(product.livemode),
      })
      .eq("id", existing.id);

    if (error) throw error;
    return;
  }

  // Managed product not yet in Supabase (e.g. out-of-order webhook delivery)
  const rawSlug = product.metadata?.galene_slug?.trim().toLowerCase() ?? "";
  const slug =
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug) && rawSlug.length <= 120
      ? rawSlug
      : slugifyFallback(cleanName, product.id);
  const rawType = product.metadata?.galene_type ?? "access";
  const type = ALLOWED_TYPES.has(rawType) ? rawType : "access";

  const { error } = await supabase.from("store_products").upsert(
    {
      slug,
      name: cleanName,
      description: cleanDescription,
      type,
      status: product.active ? "active" : "draft",
      requires_shipping: type === "physical",
      stripe_product_id: product.id,
      livemode: Boolean(product.livemode),
    },
    { onConflict: "stripe_product_id" }
  );
  if (error) throw error;
}

async function syncStripePrice(
  supabase: SupabaseClient,
  price: Stripe.Price
): Promise<void> {
  const stripeProductId =
    typeof price.product === "string" ? price.product : price.product?.id ?? null;
  if (!stripeProductId) return;

  const currency = price.currency.toLowerCase();
  if (!ALLOWED_CURRENCIES.has(currency)) return;

  const amount = price.unit_amount;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) return;

  const rawInterval = price.recurring?.interval ?? null;
  const interval = rawInterval && ALLOWED_INTERVALS.has(rawInterval) ? rawInterval : null;

  // 1) Variant-level Stripe Product match (preferred single source of truth)
  const { data: variant } = await supabase
    .from("store_product_variants")
    .select("id, product_id")
    .eq("stripe_product_id", stripeProductId)
    .maybeSingle();

  if (variant) {
    if (price.active) {
      const { error: deactErr } = await supabase
        .from("store_product_prices")
        .update({ active: false })
        .eq("variant_id", variant.id)
        .eq("currency", currency)
        .eq("active", true)
        .neq("stripe_price_id", price.id);
      if (deactErr) throw deactErr;
    }

    const { error } = await supabase.from("store_product_prices").upsert(
      {
        product_id: variant.product_id,
        variant_id: variant.id,
        stripe_price_id: price.id,
        amount,
        currency,
        interval,
        active: price.active,
        livemode: Boolean(price.livemode),
      },
      { onConflict: "stripe_price_id" }
    );
    if (error) throw error;
    return;
  }

  // 2) Legacy product-level Stripe Product fallback (links to default variant if present)
  const { data: product } = await supabase
    .from("store_products")
    .select("id")
    .eq("stripe_product_id", stripeProductId)
    .maybeSingle();

  if (!product) return;

  const { data: defaultVariant } = await supabase
    .from("store_product_variants")
    .select("id")
    .eq("product_id", product.id)
    .eq("is_default", true)
    .maybeSingle();

  if (price.active) {
    let deact = supabase
      .from("store_product_prices")
      .update({ active: false })
      .eq("currency", currency)
      .eq("active", true)
      .neq("stripe_price_id", price.id);
    deact = defaultVariant
      ? deact.eq("variant_id", defaultVariant.id)
      : deact.eq("product_id", product.id).is("variant_id", null);
    const { error: deactErr } = await deact;
    if (deactErr) throw deactErr;
  }

  const { error } = await supabase.from("store_product_prices").upsert(
    {
      product_id: product.id,
      variant_id: defaultVariant?.id ?? null,
      stripe_price_id: price.id,
      amount,
      currency,
      interval,
      active: price.active,
      livemode: Boolean(price.livemode),
    },
    { onConflict: "stripe_price_id" }
  );
  if (error) throw error;
}

async function upsertSubscriptionFromStripe(
  stripe: Stripe,
  supabase: SupabaseClient,
  subscriptionId: string,
  explicitUserId?: string | null
): Promise<void> {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const priceId = sub.items.data[0]?.price?.id ?? null;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;
  const periodEndUnix = (sub as unknown as { current_period_end?: number }).current_period_end;
  const currentPeriodEnd = periodEndUnix ? new Date(periodEndUnix * 1000).toISOString() : null;

  const userId = explicitUserId ?? (sub.metadata?.user_id || null);

  if (userId) {
    const { error } = await supabase.from("subscriptions").upsert(
      {
        user_id: userId,
        provider: "stripe",
        status: sub.status,
        current_period_end: currentPeriodEnd,
        cancel_at_period_end: sub.cancel_at_period_end,
        provider_customer_id: customerId,
        provider_subscription_id: sub.id,
        price_id: priceId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: sub.status,
      current_period_end: currentPeriodEnd,
      cancel_at_period_end: sub.cancel_at_period_end,
      provider_customer_id: customerId,
      price_id: priceId,
      updated_at: new Date().toISOString(),
    })
    .eq("provider_subscription_id", sub.id);

  if (error) throw error;
}

async function tryRecordStoreOrder(
  stripe: Stripe,
  supabase: SupabaseClient,
  session: Stripe.Checkout.Session
): Promise<boolean> {
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 1 });
  const firstItem = lineItems.data[0];
  const stripePriceId = firstItem?.price?.id ?? null;
  if (!stripePriceId) return false;

  const { data: priceRow } = await supabase
    .from("store_product_prices")
    .select("id, product_id, variant_id, amount, currency")
    .eq("stripe_price_id", stripePriceId)
    .maybeSingle();

  if (!priceRow) return false;

  if (session.payment_status !== "paid") {
    console.info(
      JSON.stringify({
        event: "store_order_skipped_unpaid",
        payment_status: session.payment_status,
      })
    );
    return true;
  }

  // Idempotency check before decrementing physical stock.
  const { data: existingOrder } = await supabase
    .from("store_orders")
    .select("id")
    .eq("stripe_checkout_session_id", session.id)
    .maybeSingle();

  if (existingOrder) return true;

  const [{ data: product }, { data: variant }] = await Promise.all([
    supabase
      .from("store_products")
      .select("id, type")
      .eq("id", priceRow.product_id)
      .maybeSingle(),
    priceRow.variant_id
      ? supabase
          .from("store_product_variants")
          .select("id, title, sku, is_default")
          .eq("id", priceRow.variant_id)
          .maybeSingle()
      : supabase
          .from("store_product_variants")
          .select("id, title, sku, is_default")
          .eq("product_id", priceRow.product_id)
          .eq("is_default", true)
          .maybeSingle(),
  ]);

  const quantity = Math.min(20, Math.max(1, firstItem?.quantity ?? 1));
  let needsManualReview = false;
  let reviewReason: string | null = null;

  if (product?.type === "physical" && variant) {
    const { data: stockResult, error: stockErr } = await supabase.rpc(
      "decrement_store_variant_stock",
      { p_variant_id: variant.id, p_quantity: quantity }
    );
    if (stockErr) {
      needsManualReview = true;
      reviewReason = "stock_decrement_error";
      console.error(JSON.stringify({ event: "store_variant_stock_decrement_error" }));
    } else if (stockResult === "out_of_stock") {
      needsManualReview = true;
      reviewReason = "out_of_stock";
      console.info(
        JSON.stringify({ event: "store_order_out_of_stock_manual_review", quantity })
      );
    } else if (stockResult === "decremented_low_stock") {
      console.info(
        JSON.stringify({ event: "store_variant_low_stock", variant_id: variant.id })
      );
    } else if (stockResult === "backordered") {
      console.info(
        JSON.stringify({ event: "store_variant_backordered", variant_id: variant.id, quantity })
      );
    }
  }

  const email = (
    session.customer_details?.email ??
    session.customer_email ??
    ""
  )
    .trim()
    .toLowerCase();

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;

  let userId: string | null = null;
  if (session.client_reference_id && UUID_RE.test(session.client_reference_id)) {
    const { data: userExists } = await supabase.rpc("auth_user_exists", {
      p_user_id: session.client_reference_id,
    });
    if (userExists === true) {
      userId = session.client_reference_id;
    }
  }

  const sessionCurrency = (session.currency ?? priceRow.currency).toLowerCase();
  const currency = ALLOWED_CURRENCIES.has(sessionCurrency) ? sessionCurrency : priceRow.currency;
  const amount = session.amount_total ?? Number(priceRow.amount) * quantity;

  const sessionWithShipping = session as Stripe.Checkout.Session & {
    collected_information?: { shipping_details?: Record<string, unknown> | null } | null;
    shipping_details?: Record<string, unknown> | null;
  };
  const shipping =
    sessionWithShipping.collected_information?.shipping_details ??
    sessionWithShipping.shipping_details ??
    null;

  const phDistinctId =
    (typeof session.metadata?.ph_distinct_id === "string" &&
      session.metadata.ph_distinct_id.slice(0, 128)) ||
    (typeof session.metadata?.distinct_id === "string" &&
      session.metadata.distinct_id.slice(0, 128)) ||
    null;

  const snapshotVariantTitle =
    variant && !variant.is_default && variant.title.trim().toLowerCase() !== "default"
      ? variant.title
      : null;

  const { data: insertedOrder, error: insertErr } = await supabase
    .from("store_orders")
    .upsert(
      {
        product_id: priceRow.product_id,
        price_id: priceRow.id,
        variant_id: variant?.id ?? null,
        variant_title: snapshotVariantTitle,
        variant_sku: variant?.sku ?? null,
        stripe_checkout_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        user_id: userId,
        email,
        quantity,
        amount,
        currency,
        status: "paid",
        needs_manual_review: needsManualReview,
        review_reason: reviewReason,
        shipping,
        ph_distinct_id: phDistinctId,
        livemode: Boolean(session.livemode),
      },
      { onConflict: "stripe_checkout_session_id", ignoreDuplicates: true }
    )
    .select("id")
    .maybeSingle();

  if (insertErr) throw insertErr;

  // Record immutable inventory ledger entry for physical sales
  if (product?.type === "physical" && variant && insertedOrder?.id) {
    const { data: latestVariant } = await supabase
      .from("store_product_variants")
      .select("stock")
      .eq("id", variant.id)
      .maybeSingle();

    await supabase.from("inventory_movements").insert({
      variant_id: variant.id,
      product_id: priceRow.product_id,
      order_id: insertedOrder.id,
      type: "sale",
      quantity_delta: -quantity,
      stock_after: latestVariant?.stock ?? 0,
      reason: "Venta confirmada por Stripe",
      sku: variant.sku ?? null,
      livemode: Boolean(session.livemode),
    });
  }

  // Send branded Galene receipt email via Resend if RESEND_API_KEY is configured
  const resendApiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  if (resendApiKey && email && insertedOrder?.id) {
    try {
      const [{ data: prodRow }, { data: tplSetting }] = await Promise.all([
        supabase.from("store_products").select("name").eq("id", priceRow.product_id).maybeSingle(),
        supabase.from("app_settings").select("value").eq("key", "email_templates").maybeSingle(),
      ]);

      const productName = prodRow?.name ?? "tu producto";
      const totalFormatted = `${(amount / 100).toLocaleString("es-CO", {
        minimumFractionDigits: currency.toLowerCase() === "cop" ? 0 : 2,
      })} ${currency.toUpperCase()}`;

      const rawTemplates =
        tplSetting?.value && typeof tplSetting.value === "object"
          ? (tplSetting.value as Record<string, { subject?: string; body?: string }>)
          : null;
      const rawSubject =
        rawTemplates?.receipt?.subject?.trim() ||
        "Confirmación de tu compra en Galene · {producto}";
      const rawBody =
        rawTemplates?.receipt?.body?.trim() ||
        [
          "Hola,",
          "",
          "¡Gracias por tu compra en Galene! Hemos recibido tu pedido y ya lo estamos preparando.",
          "",
          "Producto: {producto}{variante}",
          "Total pagado: {total}",
          "",
          "Apenas despachemos tu pedido, te enviaremos un correo con la transportadora y el número de guía.",
          "",
          "Con calma,",
          "Equipo Galene",
        ].join("\n");

      const vars: Record<string, string> = {
        producto: productName,
        variante: snapshotVariantTitle ? ` (${snapshotVariantTitle})` : "",
        total: totalFormatted,
      };
      const render = (s: string) =>
        s.replace(/\{(producto|variante|total)\}/g, (_, k: string) => vars[k] ?? "");

      const subject = render(rawSubject).replace(/[\r\n]+/g, " ").trim();
      const textBody = render(rawBody);
      const escapeHtml = (s: string) =>
        s
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      const htmlParagraphs = textBody
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map(
          (p) =>
            `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.65;color:#2B3050;">${escapeHtml(
              p
            ).replace(/\n/g, "<br/>")}</p>`
        )
        .join("");

      const from = (
        Deno.env.get("RESEND_FROM_EMAIL")?.trim() || "Galene <hola@galenerituals.com>"
      ).replace(/[\r\n]+/g, " ");

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email.replace(/[\r\n]+/g, "")],
          subject,
          text: textBody,
          html: `<div style="background:#F4EFE6;padding:24px;font-family:sans-serif;"><div style="max-width:560px;margin:0 auto;background:#FBF8F3;border:1px solid #E6E0D6;border-radius:16px;overflow:hidden;"><div style="background:#161A31;padding:20px;text-align:center;"><span style="font-size:12px;font-weight:600;letter-spacing:0.28em;color:#E9CD92;">GALENE</span></div><div style="padding:28px;">${htmlParagraphs}</div></div></div>`,
        }),
      });
    } catch {
      console.error(JSON.stringify({ event: "store_receipt_email_failed" }));
    }
  }

  await capturePostHog(phDistinctId ?? session.id, "store_order_paid", {
    product_id: priceRow.product_id,
    amount,
    currency,
    quantity,
    needs_manual_review: needsManualReview,
    ...pickUtm(session.metadata),
  });

  return true;
}

async function handleCheckoutSessionPaid(
  stripe: Stripe,
  supabase: SupabaseClient,
  session: Stripe.Checkout.Session
): Promise<void> {
  if (session.mode === "payment") {
    const handledAsStoreOrder = await tryRecordStoreOrder(stripe, supabase, session);
    if (handledAsStoreOrder) return;

    if (session.metadata?.kind === "presale") {
      if (session.payment_status !== "paid") {
        console.info(
          JSON.stringify({
            event: "presale_skipped_unpaid",
            payment_status: session.payment_status,
          })
        );
        return;
      }

      const email = (
        session.customer_details?.email ??
        session.customer_email ??
        ""
      )
        .trim()
        .toLowerCase();
      const utm = pickUtm(session.metadata);
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? null;

      const { error } = await supabase.from("presales").upsert(
        {
          stripe_session_id: session.id,
          email,
          amount_cents: session.amount_total ?? 0,
          utm,
          stripe_payment_intent_id: paymentIntentId,
        },
        { onConflict: "stripe_session_id" }
      );
      if (error) throw error;

      const phDistinctId =
        (typeof session.metadata?.ph_distinct_id === "string" &&
          session.metadata.ph_distinct_id) ||
        (typeof session.metadata?.distinct_id === "string" &&
          session.metadata.distinct_id) ||
        session.id;

      await capturePostHog(phDistinctId, "presale_paid", {
        amount_cents: session.amount_total ?? 0,
        ...utm,
      });
    }
  } else if (session.mode === "subscription") {
    if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
      return;
    }
    const subId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id;
    if (subId) {
      await upsertSubscriptionFromStripe(
        stripe,
        supabase,
        subId,
        session.client_reference_id
      );
    }
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!stripeKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    console.error(JSON.stringify({ event: "webhook_missing_env" }));
    return new Response("Server not configured", { status: 500 });
  }

  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return new Response("Missing stripe-signature", { status: 400 });
  }

  const rawBody = await req.text();
  const stripe = new Stripe(stripeKey, {
    httpClient: Stripe.createFetchHttpClient(),
  });
  const cryptoProvider = Stripe.createSubtleCryptoProvider();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      sig,
      webhookSecret,
      undefined,
      cryptoProvider
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  console.info(JSON.stringify({ event: "stripe_webhook_received", type: event.type, id: event.id }));

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  // Idempotency: insert event.id first; on conflict return 200 and stop.
  const { error: insertErr } = await supabase
    .from("stripe_events")
    .insert({ id: event.id, type: event.type });

  if (insertErr) {
    if (insertErr.code === "23505") {
      return Response.json({ received: true, duplicate: true }, { status: 200 });
    }
    console.error(JSON.stringify({ event: "stripe_events_insert_failed", id: event.id }));
    return new Response("Database error", { status: 500 });
  }

  try {
    switch (event.type) {
      case "product.created":
      case "product.updated": {
        const product = event.data.object as Stripe.Product;
        await syncStripeProduct(supabase, product);
        break;
      }

      case "price.created":
      case "price.updated": {
        const price = event.data.object as Stripe.Price;
        await syncStripePrice(supabase, price);
        break;
      }

      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutSessionPaid(stripe, supabase, session);
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        console.info(
          JSON.stringify({
            event: "checkout_async_payment_failed",
            mode: session.mode,
          })
        );
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await upsertSubscriptionFromStripe(stripe, supabase, sub.id);
        break;
      }

      case "invoice.paid":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice & {
          subscription?: string | { id: string } | null;
          parent?: { subscription_details?: { subscription?: string | { id: string } } };
        };
        const rawSub =
          invoice.subscription ?? invoice.parent?.subscription_details?.subscription ?? null;
        const subId = typeof rawSub === "string" ? rawSub : rawSub?.id ?? null;
        if (subId) {
          await upsertSubscriptionFromStripe(stripe, supabase, subId);
        }
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge & {
          invoice?: string | { id: string } | null;
        };
        const piId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id ?? null;

        if (piId) {
          const refundedAt = new Date().toISOString();

          // 1) Update store_orders
          const { data: updatedOrders, error: orderErr } = await supabase
            .from("store_orders")
            .update({ status: "refunded", refunded_at: refundedAt })
            .eq("stripe_payment_intent_id", piId)
            .select("id");
          if (orderErr) throw orderErr;

          // 2) Update legacy presales
          const { data: updatedPresales, error: presaleErr } = await supabase
            .from("presales")
            .update({ refunded_at: refundedAt })
            .eq("stripe_payment_intent_id", piId)
            .select("stripe_session_id");
          if (presaleErr) throw presaleErr;

          // Fallback lookup by checkout session if neither matched by payment_intent_id
          if (
            (!updatedOrders || updatedOrders.length === 0) &&
            (!updatedPresales || updatedPresales.length === 0)
          ) {
            const sessions = await stripe.checkout.sessions.list({
              payment_intent: piId,
              limit: 1,
            });
            const sessionId = sessions.data[0]?.id;
            if (sessionId) {
              const { error: orderFbErr } = await supabase
                .from("store_orders")
                .update({
                  status: "refunded",
                  refunded_at: refundedAt,
                  stripe_payment_intent_id: piId,
                })
                .eq("stripe_checkout_session_id", sessionId);
              if (orderFbErr) throw orderFbErr;

              const { error: presaleFbErr } = await supabase
                .from("presales")
                .update({ refunded_at: refundedAt, stripe_payment_intent_id: piId })
                .eq("stripe_session_id", sessionId);
              if (presaleFbErr) throw presaleFbErr;
            }
          }
        }

        const invoiceId =
          typeof charge.invoice === "string" ? charge.invoice : charge.invoice?.id ?? null;
        if (invoiceId) {
          const inv = (await stripe.invoices.retrieve(invoiceId)) as Stripe.Invoice & {
            subscription?: string | { id: string } | null;
          };
          const subId =
            typeof inv.subscription === "string" ? inv.subscription : inv.subscription?.id ?? null;
          if (subId) {
            await upsertSubscriptionFromStripe(stripe, supabase, subId);
          }
        }
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const piId =
          typeof dispute.payment_intent === "string"
            ? dispute.payment_intent
            : dispute.payment_intent?.id ?? null;

        if (piId) {
          const disputedAt = new Date().toISOString();
          const { error: orderErr } = await supabase
            .from("store_orders")
            .update({ status: "disputed", disputed_at: disputedAt })
            .eq("stripe_payment_intent_id", piId);
          if (orderErr) throw orderErr;

          const { error: presaleErr } = await supabase
            .from("presales")
            .update({ disputed_at: disputedAt })
            .eq("stripe_payment_intent_id", piId);
          if (presaleErr) throw presaleErr;

          console.info(JSON.stringify({ event: "charge_dispute_created", status: dispute.status }));
        }
        break;
      }

      case "charge.dispute.closed": {
        const dispute = event.data.object as Stripe.Dispute;
        const piId =
          typeof dispute.payment_intent === "string"
            ? dispute.payment_intent
            : dispute.payment_intent?.id ?? null;

        if (piId && dispute.status === "won") {
          const { error: orderErr } = await supabase
            .from("store_orders")
            .update({ status: "paid", disputed_at: null })
            .eq("stripe_payment_intent_id", piId)
            .is("refunded_at", null);
          if (orderErr) throw orderErr;

          const { error: presaleErr } = await supabase
            .from("presales")
            .update({ disputed_at: null })
            .eq("stripe_payment_intent_id", piId);
          if (presaleErr) throw presaleErr;
        }
        console.info(JSON.stringify({ event: "charge_dispute_closed", status: dispute.status }));
        break;
      }

      default:
        break;
    }

    await supabase
      .from("stripe_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", event.id);

    return Response.json({ received: true }, { status: 200 });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "stripe_webhook_failed",
        type: event.type,
        id: event.id,
        error: err instanceof Error ? err.name : "unknown",
      })
    );
    return new Response("Processing failed", { status: 500 });
  }
});
