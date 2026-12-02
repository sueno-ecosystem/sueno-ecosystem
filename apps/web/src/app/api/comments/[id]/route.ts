import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { z } from "zod";
import type { Database } from "@galene/shared";

const HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
const UuidSchema = z.string().uuid();

export async function DELETE(
  _req: Request,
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

  const { data: deleted, error } = await supabase.rpc("delete_my_comment", {
    p_comment_id: commentId.data,
  });

  if (error) {
    return Response.json({ error: "Could not remove comment." }, { status: 400, headers: HEADERS });
  }

  return Response.json({ ok: Boolean(deleted) }, { headers: HEADERS });
}
