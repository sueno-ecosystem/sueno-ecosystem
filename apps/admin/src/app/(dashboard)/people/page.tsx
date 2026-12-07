import { createClient } from "@/lib/supabase/server";
import { PeopleDashboardClient } from "@/components/people/PeopleDashboardClient";

export const dynamic = "force-dynamic";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [supabase, params] = await Promise.all([createClient(), searchParams]);
  const initialTab = params.tab === "cuentas" ? "cuentas" : "espera";

  const [{ data: waitlist }, { data: profiles }] = await Promise.all([
    supabase
      .from("waitlist")
      .select("id, email, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("profiles")
      .select("id, display_name, locale, country, marketing_opt_in, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  return (
    <PeopleDashboardClient
      waitlist={waitlist ?? []}
      accounts={profiles ?? []}
      initialTab={initialTab}
    />
  );
}
