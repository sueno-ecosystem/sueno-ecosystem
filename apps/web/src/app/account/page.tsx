import { redirect } from "next/navigation";
import { AccountClient } from "@/components/v3/AccountClient";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../pages.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Mi cuenta · Galene",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  if (!isSupabaseConfigured()) {
    redirect("/join?next=/account");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/join?next=/account");
  }

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select("status")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  let hasClaimedPresale = false;
  try {
    const { data: presaleRows } = await supabase.rpc("get_my_claimable_presale");
    const row =
      Array.isArray(presaleRows) && presaleRows.length > 0
        ? presaleRows[0]
        : null;
    hasClaimedPresale = Boolean(row?.claimed_at);
  } catch {
    hasClaimedPresale = false;
  }

  const isFounder =
    hasClaimedPresale ||
    subscription?.status === "active" ||
    subscription?.status === "trialing";

  return (
    <AccountClient
      displayName={profile?.display_name ?? ""}
      email={user.email ?? "[correo]"}
      isFounder={isFounder}
    />
  );
}
