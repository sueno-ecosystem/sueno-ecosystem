"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export interface UserOrderItem {
  id: string;
  shortCode: string;
  productName: string;
  quantity: number;
  amountLabel: string;
  status: string;
  createdAtLabel: string;
  refundedAtLabel: string | null;
  shippingSummary: string | null;
}

function statusPill(status: string): { label: string; cls: string } {
  if (status === "refunded") {
    return { label: "Reembolsado", cls: "bg-[#EFE9DE] text-[#5A6B7E]" };
  }
  if (status === "disputed" || status === "canceled") {
    return { label: "Cancelado", cls: "bg-[#EFE9DE] text-[#5A6B7E]" };
  }
  return { label: "Pagado", cls: "bg-[#E7EEE6] text-[#2f5a34]" };
}

export function PedidosClient({ orders }: { orders: UserOrderItem[] }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(orders[0]?.id ?? null);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } finally {
      router.push("/join");
      router.refresh();
    }
  }

  return (
    <div className="mx-auto grid max-w-[1180px] gap-12 px-[max(24px,4vw)] pt-11 md:grid-cols-[240px_1fr]">
      <nav
        aria-label="Mi cuenta"
        className="hidden flex-col gap-3.5 text-[15px] md:flex"
      >
        <Link href="/account#m" className="text-[#5A6B7E] no-underline hover:text-[#1F2340]">
          Membresía
        </Link>
        <Link href="/account/pedidos" className="font-medium text-[#1F2340] no-underline">
          Pedidos
        </Link>
        <Link href="/account#d" className="text-[#5A6B7E] no-underline hover:text-[#1F2340]">
          Mis datos
        </Link>
        <Link href="/account#p" className="text-[#5A6B7E] no-underline hover:text-[#1F2340]">
          Privacidad
        </Link>
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="mt-4 text-left text-[#5A6B7E] hover:text-[#1F2340]"
        >
          {signingOut ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </nav>

      <main>
        <h1 className="ma-serif m-0 text-[clamp(40px,4.6vw,58px)] leading-[1.04]">
          Pedidos
        </h1>
        <p className="mt-2.5 text-[#5A6B7E]">
          Tus compras en Galene. Los recibos los envía Stripe a tu correo.
        </p>

        <div className="mt-7 grid gap-3.5">
          {orders.length === 0 ? (
            <div className="ma-card text-sm text-[#5A6B7E]">
              Aún no tienes pedidos asociados a esta cuenta.
            </div>
          ) : (
            orders.map((order) => {
              const isOpen = openId === order.id;
              const pill = statusPill(order.status);

              return (
                <div key={order.id} className="ma-card overflow-hidden p-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : order.id)}
                    className="grid w-full grid-cols-[64px_1fr_auto_auto] items-center gap-4 px-5 py-5 text-left"
                  >
                    <div className="ma-thumb ma-thumb-art h-16 w-16 rounded-xl">
                      <span className="ma-thumb-moon" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="m-0 font-medium text-[#1F2340]">
                        {order.productName}{" "}
                        {order.quantity > 1 && (
                          <span className="ma-meta font-normal">× {order.quantity}</span>
                        )}
                      </p>
                      <p className="ma-meta mt-0.5">
                        Pedido #{order.shortCode} · {order.createdAtLabel}
                        {order.refundedAtLabel
                          ? ` · reembolsado el ${order.refundedAtLabel}`
                          : ""}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs ${pill.cls}`}>
                      {pill.label}
                    </span>
                    <span className="text-xl text-[#5A6B7E]" aria-hidden="true">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="grid gap-6 border-t border-[#E6E0D6] px-6 py-5 sm:grid-cols-2">
                      <div>
                        <p className="ma-cap m-0 text-[#5A6B7E]">Envío</p>
                        <p className="mt-2 text-[15px] text-[#1F2340]">
                          {order.shippingSummary || "Acceso digital · no requiere envío"}
                        </p>
                      </div>
                      <div>
                        <p className="ma-cap m-0 text-[#5A6B7E]">Pago</p>
                        <p className="mt-2 text-[15px] text-[#1F2340]">{order.amountLabel}</p>
                        <div className="mt-3 flex flex-wrap gap-4 text-sm">
                          <a
                            href="mailto:soporte@galenesleep.com"
                            className="underline underline-offset-4"
                          >
                            ¿Un problema con tu pedido?
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <p className="ma-meta mt-6">
          ¿Compraste en La Selección? Esas compras se hacen en la tienda de cada marca y no
          aparecen aquí.
        </p>

        <div className="ma-card mt-7 border-[#E6D9C2] bg-[#F3EBDD]">
          <p className="m-0 text-[15px] text-[#1F2340]">
            ¿Compraste sin cuenta? Si usaste este mismo correo, puedes unir tu compra en{" "}
            <Link href="/claim" className="underline underline-offset-4">
              reclamar compra
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
