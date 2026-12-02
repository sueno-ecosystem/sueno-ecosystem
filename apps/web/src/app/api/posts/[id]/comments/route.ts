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

const CreateCommentSchema = z
  .object({
    body: z.string().trim().min(1).max(1000),
    parentId: z.string().uuid().nullable().optional(),
  })
  .strict();

async function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const cookieStore = await cookies();
  return createServerClient<Database>(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await getServerSupabase();
  if (!supabase) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: HEADERS });
  }

  const { id: rawId } = await context.params;
  const postId = UuidSchema.safeParse(rawId);
  if (!postId.success) {
    return Response.json({ error: "Invalid post ID" }, { status: 400, headers: HEADERS });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: HEADERS });
  }

  const { searchParams } = new URL(req.url);
  const beforeRaw = searchParams.get("before");
  const limitRaw = Number(searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.trunc(limitRaw))) : 50;

  let before: string | undefined;
  if (beforeRaw) {
    const dt = z.string().datetime({ offset: true }).safeParse(beforeRaw);
    if (!dt.success) {
      return Response.json({ error: "Invalid before cursor" }, { status: 400, headers: HEADERS });
    }
    before = dt.data;
  }

  const { data, error } = await supabase.rpc("list_post_comments", {
    p_post_id: postId.data,
    p_before: before,
    p_limit: limit,
  });

  if (error) {
    const status = error.message.includes("forbidden") ? 403 : 500;
    return Response.json(
      { error: status === 403 ? "Members only" : "Failed to load comments" },
      { status, headers: HEADERS }
    );
  }

  return Response.json({ comments: data ?? [] }, { headers: HEADERS });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await getServerSupabase();
  if (!supabase) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: HEADERS });
  }

  const { id: rawId } = await context.params;
  const postId = UuidSchema.safeParse(rawId);
  if (!postId.success) {
    return Response.json({ error: "Invalid post ID" }, { status: 400, headers: HEADERS });
  }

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

  const parsed = CreateCommentSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Invalid comment" }, { status: 400, headers: HEADERS });
  }

  if (/(https?:\/\/|www\.)/i.test(parsed.data.body)) {
    return Response.json(
      { error: "Links are not allowed in comments." },
      { status: 400, headers: HEADERS }
    );
  }

  const { error } = await supabase.from("comments").insert({
    post_id: postId.data,
    parent_id: parsed.data.parentId ?? null,
    user_id: user.id,
    body: parsed.data.body,
  });

  if (error) {
    const msg = error.message;
    if (msg.includes("Rate limit")) {
      return Response.json({ error: "Too many comments. Please wait a moment." }, { status: 429, headers: HEADERS });
    }
    if (msg.includes("disabled")) {
      return Response.json({ error: "Comments are currently paused." }, { status: 403, headers: HEADERS });
    }
    if (msg.includes("blocked") || error.code === "42501") {
      return Response.json({ error: "Members only." }, { status: 403, headers: HEADERS });
    }
    return Response.json({ error: "Could not post comment." }, { status: 400, headers: HEADERS });
  }

  return Response.json({ ok: true }, { status: 201, headers: HEADERS });
}
