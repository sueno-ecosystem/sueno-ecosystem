import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };
const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "invite",
  "magiclink",
  "email",
  "signup",
  "recovery",
]);

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type");

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login`, { headers: NO_STORE });
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}/`, { headers: NO_STORE });
    }
    return NextResponse.redirect(`${origin}/login`, { headers: NO_STORE });
  }

  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });
    if (!error) {
      return NextResponse.redirect(`${origin}/`, { headers: NO_STORE });
    }
    return NextResponse.redirect(`${origin}/login`, { headers: NO_STORE });
  }

  // Fallback for implicit-flow invite/magic links carrying #access_token in URL fragment.
  return NextResponse.redirect(`${origin}/login`, { headers: NO_STORE });
}
