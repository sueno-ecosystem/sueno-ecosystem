import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  fetchStoreCatalog,
  fetchStoreItemBySlug,
  formatMinorPrice,
  isStoreEnabled,
  isWebStripeConfigured,
  publicMediaUrl,
} from "@/lib/store";
import { getMemberContext } from "@/lib/member-server";
import { MemberShell } from "@/components/member/MemberShell";
import { StoreBuyButton } from "@/components/StoreBuyButton";
import { PartnerOutboundLink } from "@/components/PartnerOutboundLink";
import {
  ProductGallery,
  type GallerySlide,
} from "@/components/shared/ProductGallery";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  if (!isStoreEnabled()) {
    return {
      title: "Not Found",
      robots: { index: false, follow: false },
    };
  }

  const { slug } = await params;
  const item = await fetchStoreItemBySlug(slug);
  if (!item) {
    return { title: "Producto no encontrado — Galene" };
  }

  if (item.kind === "galene") {
    const title = item.product.seo_title || `${item.product.name} — Galene`;
    const description =
      item.product.seo_description ||
      item.product.description?.slice(0, 160) ||
      "Producto oficial de Galene.";
    const ogImage = publicMediaUrl(item.images[0]?.r2_key);
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: `/tienda/${item.product.slug}`,
        ...(ogImage ? { images: [{ url: ogImage }] } : {}),
      },
    };
  }

  const title = `${item.product.name} — La Selección · Galene`;
  const description = item.product.description?.slice(0, 160) || "Selección curada por Galene.";
  const ogImage = publicMediaUrl(item.product.image_key);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `/tienda/${item.product.slug}`,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function TiendaProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ canceled?: string }>;
}) {
  await connection();
  if (!isStoreEnabled()) {
    notFound();
  }

  const [{ slug }, query, member, allCatalog] = await Promise.all([
    params,
    searchParams,
    getMemberContext(),
    fetchStoreCatalog(),
  ]);

  const item = await fetchStoreItemBySlug(slug);
  if (!item) {
    notFound();
  }

  const canceled = query.canceled === "1";

  const relatedCards: ProductCardItem[] = allCatalog
    .filter((c) => c.product.slug !== slug)
    .slice(0, 4)
    .map((c, idx) => {
      if (c.kind === "galene") {
        const pr = c.prices.find((p) => p.currency === "usd") ?? c.prices[0];
        return {
          id: `rel-g-${c.product.id}`,
          name: c.product.name,
          subline: c.product.type === "physical" ? "Hecho en Colombia" : "Acceso Galene",
          priceLabel: pr ? formatMinorPrice(pr.amount, pr.currency) : "[$__]",
          badge: "atelier",
          href: `/tienda/${c.product.slug}`,
          ctaLabel: "Comprar",
          images: c.images
            .map((im) => publicMediaUrl(im.r2_key))
            .filter((u): u is string => Boolean(u)),
          tone: idx % 2 === 0 ? "t2" : "t1",
          secondaryTone: "t3",
        };
      }
      const img = publicMediaUrl(c.product.image_key);
      return {
        id: `rel-p-${c.product.id}`,
        name: c.product.name,
        subline: `En ${c.partnerName}`,
        priceLabel:
          c.product.price_cents !== null
            ? formatMinorPrice(c.product.price_cents, c.product.currency)
            : "[$__]",
        badge: "seleccion",
        href: `/tienda/${c.product.slug}`,
        ctaLabel: `Ver en ${c.partnerName} ↗`,
        images: img ? [img] : [],
        tone: "t3",
        secondaryTone: "t1",
      };
    });

  const isGalene = item.kind === "galene";
  const slides: GallerySlide[] = isGalene
    ? item.images.length > 0
      ? item.images.map((im, i) => ({
          url: publicMediaUrl(im.r2_key),
          alt: im.alt || `${item.product.name} — foto ${i + 1}`,
          tone: i % 3 === 1 ? "t2" : i % 3 === 2 ? "t3" : "t1",
        }))
      : [{ alt: item.product.name, tone: "t1" }]
    : [
        {
          url: publicMediaUrl(item.product.image_key),
          alt: item.product.name,
          tone: "t3",
        },
      ];

  return (
    <MemberShell
      active="tienda"
      firstName={member.firstName}
      storeEnabled
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-10">
        <Link href="/tienda" className="ma-meta no-underline hover:underline">
          ← Volver a la tienda
        </Link>

        {canceled && (
          <div className="ma-card mt-5 py-3.5 text-sm text-[#5A6B7E]">
            El pago fue cancelado. Puedes intentarlo de nuevo cuando quieras.
          </div>
        )}

        <div className="mt-7 grid gap-12 md:grid-cols-[1.1fr_1fr]">
          <ProductGallery slides={slides} />

          <div>
            <span className={`ma-badge ${isGalene ? "ma-b-gal" : "ma-b-sel"}`}>
              {isGalene ? "Galene Atelier" : `La Selección · ${item.partnerName}`}
            </span>

            <h1 className="ma-serif mt-3.5 text-[clamp(36px,4vw,46px)] leading-[1.05]">
              {item.product.name}
            </h1>

            {!isGalene && item.product.price_cents !== null && (
              <p className="ma-serif mt-2.5 text-[28px]">
                {formatMinorPrice(item.product.price_cents, item.product.currency)}
              </p>
            )}

            {item.product.description && (
              <p className="mt-4 whitespace-pre-line text-[15.5px] leading-relaxed text-[#5A6B7E]">
                {item.product.description}
              </p>
            )}

            <div className="mt-6">
              {isGalene ? (
                <>
                  <StoreBuyButton
                    productId={item.product.id}
                    productType={item.product.type}
                    stock={item.product.stock}
                    prices={item.prices}
                    stripeConfigured={isWebStripeConfigured()}
                  />
                  <p className="ma-meta mt-3">
                    Pago seguro con Stripe · Apple Pay y Google Pay · envío a EE. UU. y Colombia
                  </p>
                  {item.product.type === "physical" &&
                    item.product.stock !== null &&
                    item.product.stock > 0 && (
                      <p className="ma-meta mt-1.5 text-[#8a6a2f]">
                        Quedan {item.product.stock} · si se agota, te avisamos
                      </p>
                    )}
                </>
              ) : (
                item.product.url && (
                  <PartnerOutboundLink
                    productId={item.product.id}
                    partnerName={item.partnerName}
                    href={item.product.url}
                  />
                )
              )}
            </div>

            {isGalene && (
              <div className="mt-8 border-t border-[#E6E0D6]">
                <details open className="border-b border-[#E6E0D6] py-4">
                  <summary className="cursor-pointer font-medium text-[#1F2340]">
                    Envío y devoluciones
                  </summary>
                  <p className="ma-meta mt-2.5">
                    [tiempos de envío y política de devoluciones por confirmar]
                  </p>
                </details>
                <details className="border-b border-[#E6E0D6] py-4">
                  <summary className="cursor-pointer font-medium text-[#1F2340]">
                    Cuidado
                  </summary>
                  <p className="ma-meta mt-2.5">
                    Consulta las indicaciones incluidas en el empaque de tu pieza.
                  </p>
                </details>
                <details className="border-b border-[#E6E0D6] py-4">
                  <summary className="cursor-pointer font-medium text-[#1F2340]">
                    Por qué lo hicimos
                  </summary>
                  <p className="ma-meta mt-2.5">
                    Diseñado para acompañar tus noches con calma, sin promesas exageradas.
                  </p>
                </details>
              </div>
            )}
          </div>
        </div>

        {relatedCards.length > 0 && (
          <section className="mt-20 border-t border-[#E6E0D6] pt-14">
            <h2 className="ma-serif m-0 text-[30px]">También para la noche</h2>
            <div className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
              {relatedCards.map((card) => (
                <ProductCard key={card.id} item={card} />
              ))}
            </div>
          </section>
        )}
      </main>
    </MemberShell>
  );
}
