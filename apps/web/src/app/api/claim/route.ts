import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST() {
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

  const { data, error } = await supabase.rpc("claim_my_presale");
  if (error) {
    console.error(JSON.stringify({ event: "presale_claim_error" }));
    return Response.json(
      { error: "No pudimos unir la preventa en este momento." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const claimedRow = Array.isArray(data) && data.length > 0 ? data[0] : null;
  return Response.json(
    { claimed: Boolean(claimedRow) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
