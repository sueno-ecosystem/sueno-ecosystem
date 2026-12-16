import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@galene/shared";

/**
 * Server-only Supabase service_role client.
 * Allowlisted per docs/security.md §4.4 exclusively for admin store-products,
 * store-orders, video-deletion, AI draft apply, and owner team-invite/member-lookup routes
 * AFTER verifying supabase.auth.getUser() and public.admins role.
 */
export function isServiceRoleConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase service role is not configured.");
  }

  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function logAdminAudit(params: {
  actor: string;
  tableName: string;
  rowId: string;
  action: string;
  oldData?: Json | null;
  newData?: Json | null;
}) {
  const service = createServiceClient();
  const { error } = await service.rpc("log_admin_audit", {
    p_actor: params.actor,
    p_table_name: params.tableName,
    p_row_id: params.rowId,
    p_action: params.action,
    p_old_data: params.oldData ?? undefined,
    p_new_data: params.newData ?? undefined,
  });
  if (error) {
    console.error(
      JSON.stringify({
        event: "admin_audit_log_failed",
        table: params.tableName,
        action: params.action,
        code: error.code ?? null,
      })
    );
  }
}
