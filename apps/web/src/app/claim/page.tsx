import { redirect } from "next/navigation";
import { ClaimClient, type ClaimMode } from "@/components/v3/ClaimClient";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../pages.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Reclamar preventa · Galene",
  robots: { index: false, follow: false },
};

function formatAmount(cents: number | null | undefined): string {
  if (typeof cents !== "number" || cents <= 0) return "[$__]";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)} USD`;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "[fecha]";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "[fecha]";
  return d.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function ClaimPage() {
  if (!isSupabaseConfigured()) {
    redirect("/join?next=/claim");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/join?next=/claim");
  }

  let initialMode: ClaimMode = "none";
  let paidAtLabel = "[fecha]";
  let amountLabel = "[$__]";

  try {
    const { data } = await supabase.rpc("get_my_claimable_presale");
    const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
    if (row) {
      initialMode = row.claimed_at ? "done" : "found";
      paidAtLabel = formatDate(row.created_at);
      amountLabel = formatAmount(row.amount_cents);
    }
  } catch {
    initialMode = "none";
  }

  return (
    <ClaimClient
      email={user.email ?? "[correo]"}
      initialMode={initialMode}
      paidAtLabel={paidAtLabel}
      amountLabel={amountLabel}
    />
  );
}
