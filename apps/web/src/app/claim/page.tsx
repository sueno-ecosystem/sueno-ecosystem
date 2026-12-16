import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ClaimClient, type ClaimMode } from "@/components/v3/ClaimClient";
import { MemberShell } from "@/components/member/MemberShell";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { isStoreEnabled } from "@/lib/store";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "../pages.css";

export const instant = false;

export const metadata = {
  title: "Reclamar compra · Galene",
  description: "Vincula tu compra o preventa fundadora con tu cuenta de Galene.",
  robots: { index: false, follow: false },
};

function formatAmount(cents: number | null | undefined, currency = "usd"): string {
  if (typeof cents !== "number" || cents <= 0) return "[$__]";
  const cur = currency.toLowerCase();
  if (cur === "cop") {
    return `COP $${Math.round(cents / 100).toLocaleString("es-CO")}`;
  }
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
  await connection();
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

  const email = user.email ?? "";
  const isAppleRelay = email.toLowerCase().endsWith("@privaterelay.appleid.com");

  let initialMode: ClaimMode = "none";
  let itemTitle = "Preventa fundadora";
  let paidAtLabel = "[fecha]";
  let amountLabel = "[$__]";
  let accessLabel = "[N] meses, desde el día del lanzamiento";

  try {
    const [{ data: presaleData }, { data: storeData }] = await Promise.all([
      supabase.rpc("get_my_claimable_presale"),
      supabase.rpc("get_my_claimable_store_order"),
    ]);

    const presale =
      Array.isArray(presaleData) && presaleData.length > 0 ? presaleData[0] : null;
    const storeOrder =
      Array.isArray(storeData) && storeData.length > 0 ? storeData[0] : null;

    if (presale && !presale.claimed_at) {
      initialMode = "found";
      itemTitle = "Preventa fundadora";
      paidAtLabel = formatDate(presale.created_at);
      amountLabel = formatAmount(presale.amount_cents, "usd");
    } else if (storeOrder) {
      initialMode = "found";
      itemTitle = storeOrder.product_name || "Pedido Galene";
      paidAtLabel = formatDate(storeOrder.created_at);
      amountLabel = formatAmount(storeOrder.amount, storeOrder.currency);
      accessLabel =
        storeOrder.product_type === "access" && storeOrder.access_months
          ? `${storeOrder.access_months} meses de membresía`
          : "Pedido unido a tu cuenta";
    } else if (presale?.claimed_at) {
      initialMode = "done";
      paidAtLabel = formatDate(presale.created_at);
      amountLabel = formatAmount(presale.amount_cents, "usd");
    }
  } catch {
    initialMode = "none";
  }

  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);

  return (
    <MemberShell
      active="none"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn
    >
      <ClaimClient
        email={email || "[correo]"}
        isAppleRelay={isAppleRelay}
        initialMode={initialMode}
        itemTitle={itemTitle}
        paidAtLabel={paidAtLabel}
        amountLabel={amountLabel}
        accessLabel={accessLabel}
        locale={locale}
      />
    </MemberShell>
  );
}
