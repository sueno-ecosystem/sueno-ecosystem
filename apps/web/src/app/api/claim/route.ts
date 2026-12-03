import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST() {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { error: "Servicio no disponible." },
      { status: 503, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const [presaleRes, storeRes] = await Promise.all([
    supabase.rpc("claim_my_presale"),
    supabase.rpc("claim_my_store_order"),
  ]);

  if (presaleRes.error && storeRes.error) {
    console.error(JSON.stringify({ event: "purchase_claim_error" }));
    return Response.json(
      { error: "No pudimos unir tu compra en este momento." },
      { status: 500, headers: NO_STORE }
    );
  }

  const claimedPresale =
    Array.isArray(presaleRes.data) && presaleRes.data.length > 0;
  const claimedStore =
    Array.isArray(storeRes.data) && storeRes.data.length > 0;
  const claimed = claimedPresale || claimedStore;

  let nextPath = "/inicio";
  if (claimed) {
    const [{ data: isActive }, { data: profile }] = await Promise.all([
      supabase.rpc("is_active_member"),
      supabase
        .from("profiles")
        .select("onboarding_completed_at")
        .eq("id", user.id)
        .maybeSingle(),
    ]);
    if (isActive && !profile?.onboarding_completed_at) {
      nextPath = "/bienvenida";
    }
  }

  return Response.json({ claimed, nextPath }, { headers: NO_STORE });
}
