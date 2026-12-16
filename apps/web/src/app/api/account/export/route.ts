import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "Servicio no disponible." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const [{ data: profile }, { data: subscription }, { data: restockRequests }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, locale, country, marketing_opt_in, onboarding_completed_at, timezone, tags_sync_consent, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select("provider, status, current_period_end, cancel_at_period_end")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("store_restock_requests")
      .select("variant_id, email, created_at, notified_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    account: {
      email: user.email ?? null,
      created_at: user.created_at ?? null,
    },
    profile: profile ?? null,
    subscription: subscription ?? null,
    restock_requests: restockRequests ?? [],
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="galene-datos.json"',
      "Cache-Control": "private, no-store",
    },
  });
}
