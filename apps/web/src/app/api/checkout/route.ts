import Stripe from "stripe";
import { z } from "zod";
import { captureServerEvent } from "@/lib/posthog-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSiteUrl } from "@/lib/site";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { cleanUtm } from "@/lib/utm";

const MAX_BODY_BYTES = 10_240;

const UtmSchema = z
  .object({
    utm_source: z.string().max(100).optional(),
    utm_medium: z.string().max(100).optional(),
    utm_campaign: z.string().max(100).optional(),
    utm_content: z.string().max(100).optional(),
  })
  .strict();

const CheckoutSchema = z
  .object({
    utm: UtmSchema.optional(),
    distinct_id: z.string().min(1).max(128).optional(),
    user_id: z.string().uuid().optional(),
    turnstileToken: z.string().min(1).max(2048).optional(),
  })
  .strict();

// Founding-member pre-sale (one-time payment). No login required here on purpose:
// buyers claim their membership later via a magic link sent to the purchase email.
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`checkout:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return Response.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env.STRIPE_PRICE_PRESALE;
  if (!secret || !price) {
    return Response.json({ error: "Checkout isn't set up yet." }, { status: 503 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large." }, { status: 413 });
  }

  let json: unknown = {};
  if (raw.trim().length > 0) {
    try {
      json = JSON.parse(raw);
    } catch {
      return Response.json({ error: "Invalid request." }, { status: 400 });
    }
  }

  const parsed = CheckoutSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const humanOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!humanOk) {
    return Response.json({ error: "Verification failed. Please try again." }, { status: 403 });
  }

  const utm = cleanUtm(parsed.data.utm);
  const distinctId = parsed.data.distinct_id;
  const userId = parsed.data.user_id;
  const origin = getSiteUrl(new URL(req.url).origin);

  try {
    const stripe = new Stripe(secret);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price, quantity: 1 }],
      customer_creation: "always",
      ...(userId ? { client_reference_id: userId } : {}),
      success_url: `${origin}/thanks?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?canceled=1#founding`,
      metadata: {
        kind: "presale",
        ...utm,
        ...(distinctId ? { ph_distinct_id: distinctId } : {}),
      },
    });

    await captureServerEvent(distinctId, "checkout_session_created", {
      amount: session.amount_total ?? 2900,
      ...utm,
    });

    return Response.json({ url: session.url });
  } catch {
    console.error(JSON.stringify({ event: "checkout_error" }));
    return Response.json({ error: "Couldn't start checkout. Try again." }, { status: 500 });
  }
}
