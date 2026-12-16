import Link from "next/link";

export interface ProductCardItem {
  id: string;
  name: string;
  subline: string;
  priceLabel: string;
  badge: "atelier" | "seleccion" | "paquete";
  href: string;
  external?: boolean;
  ctaLabel: string;
  images: string[];
  swatches?: string[];
  tone?: "t1" | "t2" | "t3";
  secondaryTone?: "t1" | "t2" | "t3";
}

export function ProductCard({ item }: { item: ProductCardItem }) {
  const primaryImg = item.images[0] ?? null;
  const secondaryImg = item.images[1] ?? null;
  const hasSecondary = Boolean(secondaryImg) || Boolean(item.secondaryTone);
  const dotCount = Math.max(item.images.length, hasSecondary ? 2 : 0);

  const primaryTone = item.tone ?? "t1";
  const secondTone = item.secondaryTone ?? (primaryTone === "t1" ? "t3" : "t1");

  const ctaElement = item.external ? (
    <a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="ma-btn-day"
    >
      {item.ctaLabel}
    </a>
  ) : (
    <Link href={item.href} className="ma-btn-day">
      {item.ctaLabel}
    </Link>
  );

  return (
    <article className="pc">
      <div className="pc-frame">
        {/* Primary visual */}
        <div
          className={`pc-layer ${hasSecondary ? "i1" : "solo"} ${
            !primaryImg ? `ma-thumb ma-thumb-art ${primaryTone}` : ""
          }`}
        >
          {primaryImg ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={primaryImg} alt={item.name} loading="lazy" />
          ) : (
            <span className="ma-thumb-moon" aria-hidden="true" />
          )}
        </div>

        {/* Secondary crossfade visual */}
        {hasSecondary && (
          <div
            className={`pc-layer i2 ${
              !secondaryImg ? `ma-thumb ma-thumb-art ${secondTone}` : ""
            }`}
            aria-hidden="true"
          >
            {secondaryImg ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={secondaryImg} alt="" loading="lazy" />
            ) : (
              <span className="ma-thumb-moon" />
            )}
          </div>
        )}

        <span
          className={`ma-badge pc-badge ${
            item.badge === "atelier"
              ? "ma-b-gal"
              : item.badge === "paquete"
                ? "bg-[#B8893E] text-[#161A31]"
                : "ma-b-sel"
          }`}
        >
          {item.badge === "atelier"
            ? "Galene Atelier"
            : item.badge === "paquete"
              ? "Paquete"
              : "La Selección"}
        </span>

        {dotCount > 1 && (
          <div className="pc-dots" aria-hidden="true">
            {Array.from({ length: Math.min(dotCount, 4) }, (_, idx) => (
              <i key={idx} />
            ))}
          </div>
        )}

        <div className="pc-cta">{ctaElement}</div>
      </div>

      <div className="pc-info">
        <div>
          <p className="pc-name">
            {item.external ? (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="no-underline hover:underline"
              >
                {item.name}
              </a>
            ) : (
              <Link href={item.href} className="no-underline hover:underline">
                {item.name}
              </Link>
            )}
          </p>
          <p className="pc-sub">{item.subline}</p>
          {item.swatches && item.swatches.length > 0 && (
            <div className="mt-1.5 flex items-center gap-1.5" aria-label="Colores disponibles">
              {item.swatches.slice(0, 6).map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  className="inline-block h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: hex }}
                />
              ))}
              {item.swatches.length > 6 && (
                <span className="text-[11px] text-[#5A6B7E]">
                  +{item.swatches.length - 6}
                </span>
              )}
            </div>
          )}
        </div>
        <p className="pc-price">{item.priceLabel}</p>
      </div>
    </article>
  );
}
