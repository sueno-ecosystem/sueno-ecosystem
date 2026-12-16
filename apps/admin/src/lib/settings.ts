import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  extractEmailSender,
  mergeEmailTemplates,
  type EmailSenderConfig,
  type EmailTemplatesMap,
} from "@/lib/mailto";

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

export async function getEmailConfig(): Promise<{
  templates: EmailTemplatesMap;
  sender: EmailSenderConfig;
}> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "email_templates")
    .maybeSingle();
  return {
    templates: mergeEmailTemplates(data?.value),
    sender: extractEmailSender(data?.value),
  };
}
