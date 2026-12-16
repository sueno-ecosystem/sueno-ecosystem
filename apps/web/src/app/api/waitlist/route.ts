import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { captureServerEvent } from "@/lib/posthog-server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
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

const WaitlistSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).email(),
    utm: UtmSchema.optional(),
    distinct_id: z.string().min(1).max(128).optional(),
    turnstileToken: z.string().min(1).max(2048).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`waitlist:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return Response.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return Response.json({ error: "Waitlist isn't set up yet." }, { status: 503 });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large." }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = WaitlistSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Please enter a valid email." }, { status: 400 });
  }

  const humanOk = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!humanOk) {
    return Response.json({ error: "Verification failed. Please try again." }, { status: 403 });
  }

  const { email, distinct_id: distinctId } = parsed.data;
  const utm = cleanUtm(parsed.data.utm);

  // Service role runs only on the server; the waitlist table has no public policies.
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { error } = await supabase
    .from("waitlist")
    .upsert(
      {
        email,
        utm: {
          ...utm,
          ...(distinctId ? { distinct_id: distinctId } : {}),
        },
      },
      { onConflict: "email", ignoreDuplicates: true }
    );

  if (error) {
    console.error(JSON.stringify({ event: "waitlist_error", code: error.code ?? "unknown" }));
    return Response.json({ error: "Couldn't save your email. Try again." }, { status: 500 });
  }

  await captureServerEvent(distinctId, "waitlist_join", utm);
  return Response.json({ ok: true });
}
