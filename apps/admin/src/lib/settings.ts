import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function getMembershipEnabled(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "membership_enabled")
    .maybeSingle();
  return data?.value === true;
}
