import { NextResponse } from "next/server";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const explicitNext = rawNext ? safeRedirectPath(rawNext, "") : "";

  if (!code || !isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/join?error=auth`, {
      headers: NO_STORE,
    });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(JSON.stringify({ event: "auth_callback_error" }));
      return NextResponse.redirect(`${origin}/join?error=auth`, {
        headers: NO_STORE,
      });
    }

    if (explicitNext) {
      return NextResponse.redirect(`${origin}${explicitNext}`, {
        headers: NO_STORE,
      });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(`${origin}/join?error=auth`, {
        headers: NO_STORE,
      });
    }

    const [{ data: hasUnclaimed }, { data: isActive }, { data: membershipEnabledRaw }, { data: profile }] =
      await Promise.all([
        supabase.rpc("has_unclaimed_purchase"),
        supabase.rpc("is_active_member"),
        supabase.rpc("is_membership_enabled"),
        supabase
          .from("profiles")
          .select("onboarding_completed_at")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

    const membershipEnabled = Boolean(membershipEnabledRaw);
    let destination = "/inicio";
    if (hasUnclaimed) {
      destination = "/claim";
    } else if ((!membershipEnabled || isActive) && !profile?.onboarding_completed_at) {
      destination = "/bienvenida";
    }

    return NextResponse.redirect(`${origin}${destination}`, {
      headers: NO_STORE,
    });
  } catch {
    console.error(JSON.stringify({ event: "auth_callback_exception" }));
    return NextResponse.redirect(`${origin}/join?error=auth`, {
      headers: NO_STORE,
    });
  }
}
