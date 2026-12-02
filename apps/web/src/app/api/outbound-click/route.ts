import { z } from "zod";
import { captureServerEvent } from "@/lib/posthog-server";

const MAX_BODY_BYTES = 10_240;

const ClickSchema = z
  .object({
    productId: z.string().uuid(),
    distinct_id: z.string().min(1).max(128).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const cl = req.headers.get("content-length");
  if (cl && Number(cl) > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large." }, { status: 413 });
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large." }, { status: 413 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = ClickSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  await captureServerEvent(parsed.data.distinct_id, "partner_outbound_click", {
    product_id: parsed.data.productId,
    source: "web",
    platform: "web",
  });

  return Response.json({ ok: true });
}
