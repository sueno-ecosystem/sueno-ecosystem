import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { z } from "zod";
import type { Database } from "@galene/shared";

const MAX_BODY_BYTES = 10_240;
const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
const UuidSchema = z.string().uuid();

const ReportSchema = z
  .object({
    reason: z.string().trim().min(1).max(300),
  })
  .strict();

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: HEADERS });
  }

  const { id: rawId } = await context.params;
  const commentId = UuidSchema.safeParse(rawId);
  if (!commentId.success) {
    return Response.json({ error: "Invalid comment ID" }, { status: 400, headers: HEADERS });
  }

  const cookieStore = await cookies();
  const supabase = createServerClient<Database>(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: HEADERS });
  }

  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return Response.json({ error: "Payload too large" }, { status: 413, headers: HEADERS });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400, headers: HEADERS });
  }

  const parsed = ReportSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid report" }, { status: 400, headers: HEADERS });
  }

  const { error } = await supabase.from("comment_reports").insert({
    comment_id: commentId.data,
    reporter_id: user.id,
    reason: parsed.data.reason,
  });

  if (error) {
    if (error.code === "23505") {
      return Response.json({ ok: true }, { headers: HEADERS });
    }
    if (error.code === "42501") {
      return Response.json({ error: "Members only" }, { status: 403, headers: HEADERS });
    }
    return Response.json({ error: "Could not submit report." }, { status: 400, headers: HEADERS });
  }

  return Response.json({ ok: true }, { status: 201, headers: HEADERS });
}
