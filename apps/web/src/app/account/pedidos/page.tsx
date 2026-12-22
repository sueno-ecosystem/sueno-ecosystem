import Image from "next/image";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { formatMinorPrice, isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import {
  PedidosClient,
  type UserOrderItem,
} from "@/components/member/PedidosClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Pedidos · Mi cuenta · Galene",
  description: "Historial y estado de tus pedidos en Galene.",
  robots: { index: false, follow: false },
};

function formatDateShort(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}

function summarizeShipping(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name : null;
  const addr = obj.address && typeof obj.address === "object"
    ? (obj.address as Record<string, unknown>)
    : null;
  const parts = [
    name,
    typeof addr?.line1 === "string" ? addr.line1 : null,
    typeof addr?.city === "string" ? addr.city : null,
    typeof addr?.country === "string" ? addr.country : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export default async function AccountPedidosPage() {
  await connection();
  if (!isSupabaseConfigured()) {
    redirect("/join?next=/account/pedidos");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/join?next=/account/pedidos");
  }

  const [member, locale, { data: rows }] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
    supabase
      .from("store_orders")
      .select(
        "id, variant_title, quantity, amount, currency, status, fulfillment_status, carrier, tracking_number, shipped_at, delivered_at, return_status, shipping, created_at, refunded_at, store_products(name)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  type RawOrder = {
    id: string;
    variant_title: string | null;
    quantity: number;
    amount: number;
    currency: string;
    status: string;
    fulfillment_status: string;
    carrier: string | null;
    tracking_number: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
    return_status: string;
    shipping: unknown;
    created_at: string;
    refunded_at: string | null;
    store_products: { name: string } | null;
  };

  const orders: UserOrderItem[] = ((rows ?? []) as unknown as RawOrder[]).map((r) => ({
    id: r.id,
    shortCode: r.id.slice(0, 6).toUpperCase(),
    productName: r.store_products?.name || "Pedido Galene",
    variantTitle:
      r.variant_title && r.variant_title.trim().toLowerCase() !== "default"
        ? r.variant_title.trim()
        : null,
    quantity: r.quantity,
    amountLabel: formatMinorPrice(r.amount, r.currency),
    status: r.status,
    fulfillmentStatus: r.fulfillment_status,
    carrier: r.carrier,
    trackingNumber: r.tracking_number,
    shippedAtLabel: r.shipped_at ? formatDateShort(r.shipped_at) : null,
    deliveredAtLabel: r.delivered_at ? formatDateShort(r.delivered_at) : null,
    returnStatus: r.return_status,
    createdAtLabel: formatDateShort(r.created_at),
    refundedAtLabel: r.refunded_at ? formatDateShort(r.refunded_at) : null,
    shippingSummary: summarizeShipping(r.shipping),
  }));

  return (
    <MemberShell
      active="account"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled={isStoreEnabled()}
      isSignedIn
    >
      <PedidosClient orders={orders} locale={locale} />

      {/* Inverse Shadow Transition + Midnight Blue Footer with Main Galene Ring */}
      <div className="mt-14">
        <div
          className="h-12 w-full"
          aria-hidden="true"
          style={{
            background:
              "linear-gradient(180deg, #F6F1E9 0%, #E6E0D6 14%, #A8AAB8 38%, #464E6D 70%, #1F2340 100%)",
          }}
        />
        <div
          className="overflow-hidden pb-10 pt-5 text-center text-[#F6F1E9]"
          style={{ background: "linear-gradient(180deg, #1F2340 0%, #181B33 100%)" }}
        >
          <div className="relative flex w-full justify-center" aria-hidden="true">
            <div className="relative w-[220px] sm:w-[280px]">
              <span
                className="pointer-events-none absolute bottom-[12.3%] right-[84.4%] z-0 -mb-[0.75px] h-[1.5px] w-[50vw]"
                style={{
                  background: "linear-gradient(90deg, rgba(246,241,233,0.08), #E9CD92)",
                }}
              />
              <Image
                src="/brand/galene-ring.webp"
                alt=""
                width={1670}
                height={975}
                unoptimized
                decoding="async"
                className="relative z-10 block h-auto w-full opacity-95"
                style={{
                  filter: "drop-shadow(0 -8px 20px rgba(233,205,146,0.48))",
                }}
              />
              <span
                className="pointer-events-none absolute bottom-[12.3%] left-[84.2%] z-0 -mb-[0.75px] h-[1.5px] w-[50vw]"
                style={{
                  background: "linear-gradient(90deg, #E9CD92, rgba(246,241,233,0.08))",
                }}
              />
            </div>
          </div>
          <p className="ma-serif mt-3 text-[12px] tracking-[0.34em] text-[#E9CD92]">
            GALENE ATELIER
          </p>
        </div>
      </div>
    </MemberShell>
  );
}
