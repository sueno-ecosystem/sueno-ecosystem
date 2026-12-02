import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import {
  fetchStoreCatalog,
  formatMinorPrice,
  isStoreEnabled,
  publicMediaUrl,
} from "@/lib/store";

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

  const items = await fetchStoreCatalog();

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      <header className="mb-12 flex flex-col gap-3 border-b border-line pb-8">
        <Link
          href="/"
          className="text-xs uppercase tracking-[0.2em] text-muted transition hover:text-accent"
        >
          ← Galene
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Tienda
        </h1>
        <p className="max-w-2xl text-sm text-muted sm:text-base">
          Objetos hechos para descansar mejor: piezas propias de Galene Atelier, acceso al
          Diario de las 4am y nuestra selección curada de aliados.
        </p>
      </header>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card p-10 text-center">
          <p className="text-sm text-muted">
            Aún no hay productos disponibles. Vuelve pronto.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const isGalene = item.kind === "galene";
            const slug = item.product.slug;
            const name = item.product.name;
            const description = item.product.description;
            const thumb = isGalene
              ? publicMediaUrl(item.images[0]?.r2_key)
              : publicMediaUrl(item.product.image_key);

            const priceLabel = isGalene
              ? (() => {
                  const pr =
                    item.prices.find((p) => p.currency === "usd") ?? item.prices[0];
                  return pr ? formatMinorPrice(pr.amount, pr.currency) : null;
                })()
              : item.product.price_cents !== null
                ? formatMinorPrice(item.product.price_cents, item.product.currency)
                : null;

            return (
              <Link
                key={`${item.kind}-${item.product.id}`}
                href={`/tienda/${slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition hover:border-accent/50"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-background">
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={thumb}
                      alt={name}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted">
                      Galene
                    </div>
                  )}
                  <span
                    className={`absolute left-3 top-3 rounded-full border px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm ${
                      isGalene
                        ? "border-accent/40 bg-background/80 text-accent"
                        : "border-line bg-background/80 text-muted"
                    }`}
                  >
                    {isGalene ? "Galene" : item.partnerName}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-foreground group-hover:text-accent">
                      {name}
                    </h2>
                    {description && (
                      <p className="line-clamp-2 text-sm text-muted">{description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-3">
                    <span className="font-mono text-sm font-medium text-foreground">
                      {priceLabel ?? "Ver detalles"}
                    </span>
                    <span className="text-xs font-medium text-accent">
                      {isGalene ? "Comprar →" : `Ver en ${item.partnerName} →`}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
