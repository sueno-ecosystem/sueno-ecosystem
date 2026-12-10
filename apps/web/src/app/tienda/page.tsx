import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  fetchStoreCatalog,
  formatGaleneCardPrice,
  formatMinorPrice,
  isStoreEnabled,
  publicMediaUrl,
} from "@/lib/store";
import { getMemberContext } from "@/lib/member-server";
import { MemberShell } from "@/components/member/MemberShell";
import {
  TiendaCatalogClient,
  type StoreCatalogCard,
} from "@/components/member/TiendaCatalogClient";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  if (!isStoreEnabled()) {
    return {
      title: "Not Found",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: "Tienda — Galene",
    description:
      "Galene Atelier y La Selección: pases de acceso, objetos hechos en Colombia y aliados curados para noches tranquilas.",
    openGraph: {
      title: "Tienda — Galene",
      description:
        "Pases de acceso, objetos hechos en Colombia y aliados curados para noches tranquilas.",
      url: "/tienda",
      type: "website",
    },
  };
}

export default async function TiendaPage() {
  await connection();
  if (!isStoreEnabled()) {
    notFound();
  }

  const [items, member] = await Promise.all([
    fetchStoreCatalog(),
    getMemberContext(),
  ]);

  const cards: StoreCatalogCard[] = items.map((item, idx) => {
    if (item.kind === "galene") {
      const { label: priceLabel, sortAmount } = formatGaleneCardPrice(item.prices);
      const imgs = item.images
        .map((im) => publicMediaUrl(im.r2_key))
        .filter((u): u is string => Boolean(u));
      return {
        id: `galene-${item.product.id}`,
        name: item.product.name,
        subline: item.product.type === "physical" ? "Hecho en Colombia" : "Acceso Galene",
        priceLabel,
        badge: "atelier",
        href: `/tienda/${item.product.slug}`,
        ctaLabel: "Comprar",
        images: imgs,
        swatches: item.colorSwatches,
        tone: idx % 2 === 0 ? "t1" : "t2",
        secondaryTone: "t3",
        category: item.product.type,
        sortPrice: sortAmount,
      };
    }

    if (item.kind === "bundle") {
      const img = publicMediaUrl(item.bundle.hero_image_key);
      const price =
        item.bundle.price_cents !== null
          ? formatMinorPrice(item.bundle.price_cents, "usd")
          : "Ver paquete";
      const count = item.items.length;
      return {
        id: `bundle-${item.bundle.id}`,
        name: item.bundle.title_es || item.bundle.title,
        subline:
          count > 0
            ? `Paquete · ${count} ${count === 1 ? "pieza" : "piezas"}`
            : "Paquete curado",
        priceLabel: price,
        badge: "paquete",
        href: `/tienda/${item.bundle.slug}`,
        ctaLabel: "Ver paquete",
        images: img ? [img] : [],
        tone: "t2",
        secondaryTone: "t1",
        category: "bundle",
        sortPrice: item.bundle.price_cents ?? Number.MAX_SAFE_INTEGER,
      };
    }

    const img = publicMediaUrl(item.product.image_key);
    const price =
      item.product.price_cents !== null
        ? formatMinorPrice(item.product.price_cents, item.product.currency)
        : "[$__]";

    return {
      id: `partner-${item.product.id}`,
      name: item.product.name,
      subline: `En ${item.partnerName}`,
      priceLabel: price,
      badge: "seleccion",
      href: `/tienda/${item.product.slug}`,
      ctaLabel: `Ver en ${item.partnerName} ↗`,
      images: img ? [img] : [],
      tone: "t3",
      secondaryTone: idx % 2 === 0 ? "t2" : "t1",
      category: "partner",
      sortPrice: item.product.price_cents ?? Number.MAX_SAFE_INTEGER,
    };
  });

  return (
    <MemberShell
      active="tienda"
      firstName={member.firstName}
      avatarUrl={member.avatarUrl}
      storeEnabled
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-11">
        <TiendaCatalogClient items={cards} />
      </main>
    </MemberShell>
  );
}
