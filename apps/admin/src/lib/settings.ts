import "server-only";

import { createClient } from "@/lib/supabase/server";
import { mergeEmailTemplates, type EmailTemplatesMap } from "@/lib/mailto";

export async function getMembershipEnabled(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "membership_enabled")
    .maybeSingle();
  return data?.value === true;
}

export async function getEmailTemplates(): Promise<EmailTemplatesMap> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "email_templates")
    .maybeSingle();
  return mergeEmailTemplates(data?.value);
}
