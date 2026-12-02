import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  fetchStoreItemBySlug,
  formatMinorPrice,
  isStoreEnabled,
  isWebStripeConfigured,
  publicMediaUrl,
} from "@/lib/store";
import { StoreBuyButton } from "@/components/StoreBuyButton";
import { PartnerOutboundLink } from "@/components/PartnerOutboundLink";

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

  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const item = await fetchStoreItemBySlug(slug);
  if (!item) {
    notFound();
  }

  const canceled = query.canceled === "1";

  if (item.kind === "galene") {
    const { product, prices, images } = item;
    const primaryImg = publicMediaUrl(images[0]?.r2_key);

    return (
      <main className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <Link
          href="/tienda"
          className="inline-block text-xs uppercase tracking-[0.2em] text-muted transition hover:text-accent"
        >
          ← Volver a la tienda
        </Link>

        {canceled && (
          <div className="mt-6 rounded-xl border border-line bg-card px-4 py-3 text-xs text-muted">
            El pago fue cancelado. Puedes intentarlo de nuevo cuando quieras.
          </div>
        )}

        <div className="mt-8 grid gap-10 md:grid-cols-2">
          <div className="space-y-4">
            <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-card">
              {primaryImg ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={primaryImg}
                  alt={images[0]?.alt || product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted">
                  Galene
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.slice(1, 5).map((img) => {
                  const url = publicMediaUrl(img.r2_key);
                  if (!url) return null;
                  return (
                    <div
                      key={img.id}
                      className="aspect-square overflow-hidden rounded-lg border border-line bg-card"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={img.alt || product.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <span className="inline-block rounded-full border border-accent/40 bg-accent/10 px-3 py-0.5 text-xs font-medium text-accent">
                Galene
              </span>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                {product.name}
              </h1>
              {product.description && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted sm:text-base">
                  {product.description}
                </p>
              )}

              <div className="flex flex-wrap gap-2 text-xs text-muted">
                {product.type === "access" && product.access_months && (
                  <span className="rounded-md border border-line bg-card px-2.5 py-1">
                    Acceso por {product.access_months} meses
                  </span>
                )}
                {product.type === "physical" && (
                  <span className="rounded-md border border-line bg-card px-2.5 py-1">
                    {product.stock === 0
                      ? "Sin stock"
                      : product.stock !== null
                        ? `${product.stock} disponibles`
                        : "Envío físico"}
                  </span>
                )}
              </div>
            </div>

            <div className="border-t border-line pt-6">
              <StoreBuyButton
                productId={product.id}
                productType={product.type}
                stock={product.stock}
                prices={prices}
                stripeConfigured={isWebStripeConfigured()}
              />
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Partner product
  const { product, partnerName } = item;
  const imgUrl = publicMediaUrl(product.image_key);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
      <Link
        href="/tienda"
        className="inline-block text-xs uppercase tracking-[0.2em] text-muted transition hover:text-accent"
      >
        ← Volver a la tienda
      </Link>

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-2xl border border-line bg-card">
          {imgUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={imgUrl} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              {partnerName}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <span className="inline-block rounded-full border border-line bg-card px-3 py-0.5 text-xs font-medium text-muted">
              La Selección · {partnerName}
            </span>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              {product.name}
            </h1>
            {product.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted sm:text-base">
                {product.description}
              </p>
            )}
            {product.price_cents !== null && (
              <p className="font-mono text-xl font-semibold text-foreground">
                {formatMinorPrice(product.price_cents, product.currency)}
              </p>
            )}
          </div>

          <div className="border-t border-line pt-6">
            {product.url && (
              <PartnerOutboundLink
                productId={product.id}
                partnerName={partnerName}
                href={product.url}
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
