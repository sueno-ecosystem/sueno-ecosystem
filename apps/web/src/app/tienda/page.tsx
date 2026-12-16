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
import { getRequestLocale } from "@/lib/i18n-server";
import { localizePath } from "@/lib/i18n";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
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
      description: "Página no encontrada.",
      robots: { index: false, follow: false },
    };
  }
  const locale = await getRequestLocale();
  const seo = await getSiteSeo(locale);
  const isEn = locale === "en";
  return buildPageMetadata({
    seo,
    locale,
    path: "/tienda",
    pageTitle: isEn ? "Store" : "Tienda",
    description: isEn
      ? "Galene Atelier and La Selección: objects handmade in Colombia and curated picks for restful nights."
      : "Galene Atelier y La Selección: objetos hechos en Colombia y aliados curados para noches tranquilas.",
  });
}

export default async function TiendaPage() {
  await connection();
  if (!isStoreEnabled()) {
    notFound();
  }

  const [items, member, locale] = await Promise.all([
    fetchStoreCatalog(),
    getMemberContext(),
    getRequestLocale(),
  ]);
  const isEn = locale === "en";

  const cards: StoreCatalogCard[] = items.map((item, idx) => {
    if (item.kind === "galene") {
      const { label: priceLabel, sortAmount } = formatGaleneCardPrice(item.prices);
      const imgs = item.images
        .map((im) => publicMediaUrl(im.r2_key))
        .filter((u): u is string => Boolean(u));
      return {
        id: `galene-${item.product.id}`,
        name: item.product.name,
        subline:
          item.product.type === "physical"
            ? isEn
              ? "Handmade in Colombia"
              : "Hecho en Colombia"
            : isEn
              ? "Galene Access"
              : "Acceso Galene",
        priceLabel,
        badge: "atelier",
        href: localizePath(`/tienda/${item.product.slug}`, locale),
        ctaLabel: isEn ? "Shop" : "Comprar",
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
          : isEn
            ? "View bundle"
            : "Ver paquete";
      const count = item.items.length;
      return {
        id: `bundle-${item.bundle.id}`,
        name: isEn
          ? item.bundle.title || item.bundle.title_es || item.bundle.title
          : item.bundle.title_es || item.bundle.title,
        subline:
          count > 0
            ? isEn
              ? `Bundle · ${count} ${count === 1 ? "piece" : "pieces"}`
              : `Paquete · ${count} ${count === 1 ? "pieza" : "piezas"}`
            : isEn
              ? "Curated bundle"
              : "Paquete curado",
        priceLabel: price,
        badge: "paquete",
        href: localizePath(`/tienda/${item.bundle.slug}`, locale),
        ctaLabel: isEn ? "View bundle" : "Ver paquete",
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
      subline: isEn ? `At ${item.partnerName}` : `En ${item.partnerName}`,
      priceLabel: price,
      badge: "seleccion",
      href: localizePath(`/tienda/${item.product.slug}`, locale),
      ctaLabel: isEn ? `View at ${item.partnerName} ↗` : `Ver en ${item.partnerName} ↗`,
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
        <TiendaCatalogClient items={cards} locale={locale} />
      </main>
    </MemberShell>
  );
}
