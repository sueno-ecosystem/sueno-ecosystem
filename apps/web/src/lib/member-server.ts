import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@galene/shared";

export interface MemberContext {
  userId: string | null;
  email: string | null;
  isMember: boolean;
  canParticipate: boolean;
  membershipEnabled: boolean;
  firstName: string | null;
  avatarUrl: string | null;
  commentsEnabled: boolean;
}

function safeHttpsAvatar(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function createWebServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const cookieStore = await cookies();
  return createServerClient<Database>(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Read-only in Server Components
      },
    },
  });
}

export async function getMemberContext(): Promise<MemberContext> {
  const supabase = await createWebServerSupabase();
  if (!supabase) {
    return {
      userId: null,
      email: null,
      isMember: false,
      canParticipate: false,
      membershipEnabled: false,
      firstName: null,
      avatarUrl: null,
      commentsEnabled: true,
    };
  }

  const [
    {
      data: { user },
    },
    { data: membershipEnabledRaw },
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("is_membership_enabled"),
  ]);

  const membershipEnabled = Boolean(membershipEnabledRaw);

  if (!user) {
    return {
      userId: null,
      email: null,
      isMember: false,
      canParticipate: false,
      membershipEnabled,
      firstName: null,
      avatarUrl: null,
      commentsEnabled: true,
    };
  }

  const [{ data: active }, { data: canPart }, { data: profile }, { data: setting }] =
    await Promise.all([
      supabase.rpc("is_active_member"),
      supabase.rpc("can_participate"),
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      supabase
        .from("app_settings")
        .select("value")
        .eq("key", "comments_enabled")
        .maybeSingle(),
    ]);

  const firstName =
    profile?.display_name?.trim().split(/\s+/)[0] || null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const avatarUrl = safeHttpsAvatar(meta.avatar_url ?? meta.picture);
  const commentsEnabled = setting?.value === false ? false : true;

  return {
    userId: user.id,
    email: user.email ?? null,
    isMember: Boolean(active),
    canParticipate: Boolean(canPart),
    membershipEnabled,
    firstName,
    avatarUrl,
    commentsEnabled,
  };
}
