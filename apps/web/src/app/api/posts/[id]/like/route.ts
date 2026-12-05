import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };
const UuidSchema = z.string().uuid();

async function getPostLikeCount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  postId: string
): Promise<number> {
  const { data } = await supabase
    .from("post_like_counts")
    .select("likes_count")
    .eq("post_id", postId)
    .maybeSingle();
  return data?.likes_count ?? 0;
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: NO_STORE });
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid post id" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const [{ data: canPart }, { data: isAdmin }] = await Promise.all([
    supabase.rpc("can_participate"),
    supabase.rpc("is_admin"),
  ]);
  if (!canPart && !isAdmin) {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const { error } = await supabase
    .from("post_likes")
    .insert({ post_id: parsedId.data, user_id: user.id });

  // Ignore unique_violation (23505) so POST is idempotent.
  if (error && error.code !== "23505") {
    const isRate = error.message.toLowerCase().includes("rate limit");
    console.error(JSON.stringify({ event: "post_like_insert_error", code: error.code }));
    return Response.json(
      { error: isRate ? "Demasiados me gusta en poco tiempo." : "No pudimos guardar tu me gusta." },
      { status: isRate ? 429 : 400, headers: NO_STORE }
    );
  }

  const likesCount = await getPostLikeCount(supabase, parsedId.data);
  return Response.json({ liked: true, likesCount }, { headers: NO_STORE });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return Response.json({ error: "Service unavailable" }, { status: 503, headers: NO_STORE });
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid post id" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const { error } = await supabase
    .from("post_likes")
    .delete()
    .eq("post_id", parsedId.data)
    .eq("user_id", user.id);

  if (error) {
    console.error(JSON.stringify({ event: "post_like_delete_error", code: error.code }));
    return Response.json(
      { error: "No pudimos quitar tu me gusta." },
      { status: 400, headers: NO_STORE }
    );
  }

  const likesCount = await getPostLikeCount(supabase, parsedId.data);
  return Response.json({ liked: false, likesCount }, { headers: NO_STORE });
}
