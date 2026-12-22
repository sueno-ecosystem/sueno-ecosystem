import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { isStoreEnabled } from "@/lib/store";
import { MemberShell } from "@/components/member/MemberShell";
import { CarritoClient } from "@/components/member/CarritoClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Carrito · Tienda · Galene",
  description: "Tu bolsa de objetos para la noche en Galene.",
  robots: { index: false, follow: false },
};

export default async function CarritoPage() {
  await connection();
  if (!isStoreEnabled()) {
    notFound();
  }

  const [member, locale] = await Promise.all([
    getMemberContext(),
    getRequestLocale(),
  ]);

  return (
    <MemberShell
      active="tienda"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled
      isSignedIn={Boolean(member.userId)}
    >
      <CarritoClient locale={locale} />
    </MemberShell>
  );
}
