import { NextResponse } from "next/server";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/account");

  if (!code || !isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/join?error=auth`, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(JSON.stringify({ event: "auth_callback_error" }));
      return NextResponse.redirect(`${origin}/join?error=auth`, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }
  } catch {
    console.error(JSON.stringify({ event: "auth_callback_exception" }));
    return NextResponse.redirect(`${origin}/join?error=auth`, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }

  return NextResponse.redirect(`${origin}${next}`, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
