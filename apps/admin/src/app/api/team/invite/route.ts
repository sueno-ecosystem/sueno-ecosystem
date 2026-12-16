import { z } from "zod";
import { NextResponse } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createServiceClient, isServiceRoleConfigured } from "@/lib/supabase/service";
import { getAdminUrl } from "@/lib/site";

const MAX_BODY_BYTES = 10_240;
const NO_STORE = { "Cache-Control": "private, no-store" };

const InviteBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(["owner", "editor", "reviewer"]),
  })
  .strict();

function isExistingUserError(message: string | undefined, status?: number): boolean {
  if (status === 422) return true;
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("already") ||
    lower.includes("registered") ||
    lower.includes("exists")
  );
}

async function findUserByEmail(
  service: ReturnType<typeof createServiceClient>,
  email: string
): Promise<{ id: string; lastSignInAt: string | null } | null> {
  const perPage = 200;
  for (let page = 1; page <= 25; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage });
    if (error) {
      console.error(
        JSON.stringify({
          event: "team_invite_list_users_failed",
          code: error.code ?? null,
        })
      );
      return null;
    }
    const users = data?.users ?? [];
    const match = users.find((u) => u.email?.toLowerCase() === email);
    if (match) {
      return { id: match.id, lastSignInAt: match.last_sign_in_at ?? null };
    }
    if (users.length < perPage) break;
  }
  return null;
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Configuración de autenticación incompleta." },
      { status: 503, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const { data: callerRole } = await supabase.rpc("admin_role");
  if (callerRole !== "owner") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: NO_STORE });
  }

  let bodyJson: unknown;
  try {
    bodyJson = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: NO_STORE });
  }

  const parsed = InviteBodySchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Ingresa un correo electrónico válido y un rol válido." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { email, role } = parsed.data;
  const service = createServiceClient();
  const redirectTo = `${getAdminUrl()}/auth/callback`;

  let userId: string | null = null;
  let invited = false;
  let lastSignInAt: string | null = null;

  const { data: inviteData, error: inviteError } =
    await service.auth.admin.inviteUserByEmail(email, { redirectTo });

  if (!inviteError && inviteData?.user?.id) {
    userId = inviteData.user.id;
    invited = true;
    lastSignInAt = inviteData.user.last_sign_in_at ?? null;
  } else if (isExistingUserError(inviteError?.message, inviteError?.status)) {
    const existing = await findUserByEmail(service, email);
    if (!existing) {
      return NextResponse.json(
        { error: "El correo ya existe, pero no pudimos localizar su cuenta." },
        { status: 500, headers: NO_STORE }
      );
    }
    userId = existing.id;
    invited = false;
    lastSignInAt = existing.lastSignInAt;
  } else {
    console.error(
      JSON.stringify({
        event: "team_invite_failed",
        code: inviteError?.code ?? null,
        status: inviteError?.status ?? null,
      })
    );
    return NextResponse.json(
      { error: "No se pudo enviar la invitación por correo." },
      { status: 500, headers: NO_STORE }
    );
  }

  const { data: existingAdmin } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (existingAdmin) {
    return NextResponse.json(
      { error: "Esta persona ya tiene acceso al panel." },
      { status: 409, headers: NO_STORE }
    );
  }

  const { data: inserted, error: insertError } = await supabase
    .from("admins")
    .insert({ user_id: userId, role })
    .select("*")
    .single();

  if (insertError || !inserted) {
    console.error(
      JSON.stringify({
        event: "team_admin_insert_failed",
        code: insertError?.code ?? null,
      })
    );
    return NextResponse.json(
      { error: insertError?.message ?? "No se pudo otorgar el acceso al equipo." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      data: {
        ...inserted,
        email,
        lastSignInAt,
      },
      invited,
    },
    { status: 201, headers: NO_STORE }
  );
}
