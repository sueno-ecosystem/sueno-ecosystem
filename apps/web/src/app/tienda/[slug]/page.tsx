import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  fetchStoreCatalog,
  fetchStoreItemBySlug,
  formatGaleneCardPrice,
  formatMinorPrice,
  isSafeExternalUrl,
  isStoreEnabled,
  isWebStripeConfigured,
  publicMediaUrl,
} from "@/lib/store";
import { getMemberContext } from "@/lib/member-server";
import { getRequestLocale } from "@/lib/i18n-server";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { MemberShell } from "@/components/member/MemberShell";
import { StoreProductDetailClient } from "@/components/StoreProductDetailClient";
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
      description: "Página no encontrada.",
      robots: { index: false, follow: false },
    };
  }

  const [{ slug }, locale] = await Promise.all([params, getRequestLocale()]);
  const [seo, item] = await Promise.all([getSiteSeo(locale), fetchStoreItemBySlug(slug)]);
  if (!item) {
    return buildPageMetadata({
      seo,
      locale,
      path: `/tienda/${slug}`,
      pageTitle: locale === "en" ? "Product not found" : "Producto no encontrado",
      description: seo.homeDescription,
      robots: { index: false, follow: false },
    });
  }

  if (item.kind === "galene") {
    const ogImage = publicMediaUrl(item.images[0]?.r2_key);
    return buildPageMetadata({
      seo,
      locale,
      path: `/tienda/${item.product.slug}`,
      pageTitle: item.product.name,
      overrideTitle: item.product.seo_title,
      description:
        item.product.seo_description ||
        item.product.description?.slice(0, 160) ||
        seo.homeDescription,
      ogImageUrl: ogImage,
    });
  }

  if (item.kind === "bundle") {
    const bundleTitle =
      locale === "en"
        ? item.bundle.title || item.bundle.title_es
        : item.bundle.title_es || item.bundle.title;
    const bundleDesc =
      locale === "en"
        ? item.bundle.description || item.bundle.description_es
        : item.bundle.description_es || item.bundle.description;
    const ogImage = publicMediaUrl(item.bundle.hero_image_key);
    return buildPageMetadata({
      seo,
      locale,
      path: `/tienda/${item.bundle.slug}`,
      pageTitle: bundleTitle,
      overrideTitle: item.bundle.seo_title,
      description: item.bundle.seo_description || bundleDesc?.slice(0, 160) || seo.homeDescription,
      ogImageUrl: ogImage,
    });
  }

  const ogImage = publicMediaUrl(item.product.image_key);
  return buildPageMetadata({
    seo,
    locale,
    path: `/tienda/${item.product.slug}`,
    pageTitle: item.product.name,
    description: item.product.description?.slice(0, 160) || seo.homeDescription,
    ogImageUrl: ogImage,
  });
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

  const [{ slug }, query, member, allCatalog, locale] = await Promise.all([
    params,
    searchParams,
    getMemberContext(),
    fetchStoreCatalog(),
    getRequestLocale(),
  ]);

  const item = await fetchStoreItemBySlug(slug);
  if (!item) {
    notFound();
  }

  const canceled = query.canceled === "1";

  const relatedCards: ProductCardItem[] = allCatalog
    .filter((c) => {
      const s = c.kind === "bundle" ? c.bundle.slug : c.product.slug;
      return s !== slug;
    })
    .slice(0, 4)
    .map((c, idx) => {
      if (c.kind === "galene") {
        const { label: priceLabel } = formatGaleneCardPrice(c.prices);
        return {
          id: `rel-g-${c.product.id}`,
          name: c.product.name,
          subline: c.product.type === "physical" ? "Hecho en Colombia" : "Acceso Galene",
          priceLabel,
          badge: "atelier",
          href: `/tienda/${c.product.slug}`,
          ctaLabel: "Comprar",
          images: c.images
            .map((im) => publicMediaUrl(im.r2_key))
            .filter((u): u is string => Boolean(u)),
          swatches: c.colorSwatches,
          tone: idx % 2 === 0 ? "t2" : "t1",
          secondaryTone: "t3",
        };
      }
      if (c.kind === "bundle") {
        const img = publicMediaUrl(c.bundle.hero_image_key);
        return {
          id: `rel-b-${c.bundle.id}`,
          name: c.bundle.title_es || c.bundle.title,
          subline: `Paquete · ${c.items.length} ${c.items.length === 1 ? "pieza" : "piezas"}`,
          priceLabel:
            c.bundle.price_cents !== null
              ? formatMinorPrice(c.bundle.price_cents, "usd")
              : "Ver paquete",
          badge: "paquete",
          href: `/tienda/${c.bundle.slug}`,
          ctaLabel: "Ver paquete",
          images: img ? [img] : [],
          tone: "t2",
          secondaryTone: "t1",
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
          id: im.id,
          url: publicMediaUrl(im.r2_key),
          alt: im.alt || `${item.product.name} — foto ${i + 1}`,
          tone: i % 3 === 1 ? "t2" : i % 3 === 2 ? "t3" : "t1",
        }))
      : [{ alt: item.product.name, tone: "t1" }]
    : item.kind === "bundle"
      ? [
          {
            url: publicMediaUrl(item.bundle.hero_image_key),
            alt:
              item.bundle.hero_image_alt ||
              item.bundle.title_es ||
              item.bundle.title,
            tone: "t2",
          },
        ]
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
      avatarUrl={member.avatarUrl}
      storeEnabled
      isSignedIn={Boolean(member.userId)}
    >
      <main className="ma-wrap pt-10">
        <div className="flex items-center justify-between">
          <Link
            href="/tienda"
            aria-label={locale === "en" ? "Back to store" : "Volver a la tienda"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] no-underline transition hover:border-[#B8893E]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </Link>
          <span className="ma-cap text-[#8A6528]">
            {locale === "en" ? "Store" : "Tienda"}
          </span>
          <span className="w-10" aria-hidden="true" />
        </div>

        {/* Centered Editorial Top (matches other pages) */}
        <section className="pt-3 text-center">
          <p className="ma-cap m-0 text-[#8A6528]">
            {isGalene
              ? "Galene Atelier"
              : item.kind === "bundle"
                ? locale === "en"
                  ? "Night bundle"
                  : "Paquete de noche"
                : "La Selección"}
          </p>
          <h1 className="ma-serif m-0 mt-1.5 text-[clamp(36px,4.5vw,56px)] leading-[1.03] text-[#1F2340]">
            {isGalene
              ? item.product.name
              : item.kind === "bundle"
                ? locale === "en"
                  ? item.bundle.title || item.bundle.title_es
                  : item.bundle.title_es || item.bundle.title
                : item.product.name}
          </h1>
        </section>

        {/* Secondary Ring Side-to-Side */}
        <div className="relative my-6 w-full overflow-hidden" aria-hidden="true">
          <Image
            src="/brand/galene-ring-top.webp"
            alt=""
            width={3840}
            height={640}
            unoptimized
            decoding="async"
            className="mx-auto block h-[52px] w-[108%] max-w-none object-cover sm:h-[70px] md:h-[84px]"
            style={{
              filter:
                "drop-shadow(0 -6px 14px rgba(233,205,146,0.45)) drop-shadow(0 12px 22px rgba(31,35,64,0.22))",
            }}
          />
        </div>

        {canceled && (
          <div className="ma-card mt-5 py-3.5 text-sm text-[#5A6B7E]">
            El pago fue cancelado. Puedes intentarlo de nuevo cuando quieras.
          </div>
        )}

        {isGalene ? (
          <StoreProductDetailClient
            product={item.product}
            slides={slides}
            options={item.options}
            variants={item.variants}
            stripeConfigured={isWebStripeConfigured()}
            userEmail={member.email}
          />
        ) : item.kind === "bundle" ? (
          <div className="mt-7 grid gap-12 md:grid-cols-[1.1fr_1fr]">
            <ProductGallery slides={slides} />

            <div>
              <span className="ma-badge bg-[#B8893E] text-[#161A31]">Paquete curado · Galene</span>

              <h1 className="ma-serif mt-3.5 text-[clamp(36px,4vw,46px)] leading-[1.05]">
                {item.bundle.title_es || item.bundle.title}
              </h1>

              <div className="mt-3 flex flex-wrap items-center gap-3">
                {item.bundle.price_cents !== null && (
                  <p className="ma-serif m-0 text-[28px]">
                    {formatMinorPrice(item.bundle.price_cents, "usd")}
                  </p>
                )}
                {item.bundle.discount_code && (
                  <span className="rounded-full border border-[#D8C5A0] bg-[#F4EFE6] px-3 py-1 font-mono text-xs font-semibold text-[#8A6528]">
                    Código: {item.bundle.discount_code}
                  </span>
                )}
              </div>

              {(item.bundle.description_es || item.bundle.description) && (
                <p className="mt-4 whitespace-pre-line text-[15.5px] leading-relaxed text-[#5A6B7E]">
                  {item.bundle.description_es || item.bundle.description}
                </p>
              )}

              {/* Included Products */}
              {item.items.length > 0 && (
                <div className="mt-6 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5">
                  <p className="ma-cap m-0 text-[#8A6528]">
                    Qué incluye este paquete ({item.items.length})
                  </p>
                  <ul className="mt-3 divide-y divide-[#EFE7D9]">
                    {item.items.map(({ product, quantity }) => {
                      const thumb = publicMediaUrl(product.image_key);
                      return (
                        <li key={product.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E6E0D6] bg-[#F4EFE6]">
                              {thumb && (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={thumb}
                                  alt={product.name_es || product.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/tienda/${product.slug}`}
                                className="block truncate text-sm font-medium text-[#1F2340] no-underline hover:underline"
                              >
                                {product.name_es || product.name}
                              </Link>
                              <span className="text-xs text-[#5A6B7E]">Cantidad: {quantity}</span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {/* Characteristics */}
              {Array.isArray(item.bundle.characteristics) &&
                item.bundle.characteristics.length > 0 && (
                  <div className="mt-6 border-t border-[#E6E0D6] pt-5">
                    <p className="ma-cap m-0 text-[#5A6B7E]">Características</p>
                    <ul className="mt-2.5 space-y-1.5 pl-4 text-sm text-[#1F2340]">
                      {(item.bundle.characteristics as unknown[])
                        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
                        .map((c, idx) => (
                          <li key={idx} className="list-disc">
                            {c}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

              {/* Bundle Specs & Policies Accordions */}
              <div className="mt-6 divide-y divide-[#E6E0D6] border-y border-[#E6E0D6]">
                {item.bundle.measurements && (
                  <details className="py-3.5">
                    <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                      Medidas y especificaciones
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                      {item.bundle.measurements}
                    </p>
                  </details>
                )}
                {item.bundle.care_instructions && (
                  <details className="py-3.5">
                    <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                      Cuidados
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                      {item.bundle.care_instructions}
                    </p>
                  </details>
                )}
                {item.bundle.shipping_returns_policy && (
                  <details className="py-3.5">
                    <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                      Envíos y devoluciones
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                      {item.bundle.shipping_returns_policy}
                    </p>
                  </details>
                )}
                {item.bundle.why_we_made_it && (
                  <details className="py-3.5">
                    <summary className="cursor-pointer text-sm font-medium text-[#1F2340]">
                      Por qué lo armamos así
                    </summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                      {item.bundle.why_we_made_it}
                    </p>
                  </details>
                )}
              </div>

              {isSafeExternalUrl(item.bundle.url) && item.bundle.url && (
                <div className="mt-6">
                  <a
                    href={item.bundle.url}
                    target="_blank"
                    rel="noopener noreferrer sponsored"
                    className="ma-btn-day inline-flex w-full justify-center py-3.5 text-center"
                  >
                    Comprar paquete ↗
                  </a>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-7 grid gap-12 md:grid-cols-[1.1fr_1fr]">
            <ProductGallery slides={slides} />

            <div>
              <span className="ma-badge ma-b-sel">
                {`La Selección · ${item.partnerName}`}
              </span>

              <h1 className="ma-serif mt-3.5 text-[clamp(36px,4vw,46px)] leading-[1.05]">
                {item.product.name}
              </h1>

              {item.product.price_cents !== null && (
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
                {item.product.url && (
                  <PartnerOutboundLink
                    productId={item.product.id}
                    partnerName={item.partnerName}
                    href={item.product.url}
                  />
                )}
              </div>
            </div>
          </div>
        )}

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
