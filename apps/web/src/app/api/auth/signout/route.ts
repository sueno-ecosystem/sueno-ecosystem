import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      console.error(JSON.stringify({ event: "signout_error" }));
    }
  }

  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
