"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";
import type { Locale } from "@/lib/i18n";

export interface StoreCatalogCard extends ProductCardItem {
  category: string;
  sortPrice: number;
}

export function TiendaCatalogClient({
  items,
  locale = "es",
}: {
  items: StoreCatalogCard[];
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const [collection, setCollection] = useState<"all" | "atelier" | "seleccion" | "paquete">("all");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc">("featured");

  const filtered = useMemo(() => {
    const base = items.filter((it) => {
      if (collection !== "all" && it.badge !== collection) return false;
      if (category !== "all" && it.category !== category) return false;
      return true;
    });
    if (sortBy === "price_asc") {
      return [...base].sort((a, b) => a.sortPrice - b.sortPrice);
    }
    if (sortBy === "price_desc") {
      return [...base].sort((a, b) => b.sortPrice - a.sortPrice);
    }
    return base;
  }, [items, collection, category, sortBy]);

  const featured = items[0] ?? null;
  const isDefaultView =
    collection === "all" && category === "all" && sortBy === "featured";
  const gridItems =
    isDefaultView && featured
      ? filtered.filter((it) => it.id !== featured.id)
      : filtered;

  const formatCompactPrice = (label: string) => {
    if (!label.toUpperCase().includes("COP")) return label;
    const digits = label.replace(/[^\d]/g, "");
    const num = Number(digits);
    if (Number.isFinite(num) && num >= 1000) {
      return `${Math.round(num / 1000)}K`;
    }
    return label;
  };

  return (
    <div>
      {/* Midnight Hero: Title ABOVE Main Galene Half-Ring + Gold Subtitle on Solid #1F2340 (9.92:1 contrast) */}
      <div className="mb-8 overflow-hidden rounded-[28px] shadow-[0_20px_48px_rgba(31,35,64,0.16)]">
        <section
          className="px-6 pb-5 pt-8 text-center text-[#F6F1E9]"
          style={{ background: "linear-gradient(180deg, #181B33 0%, #1F2340 100%)" }}
        >
          <p className="ma-cap m-0 text-[#E9CD92]">
            {isEn ? "Atelier & Curated" : "Atelier y Selección"}
          </p>
          <h1 className="ma-serif m-0 mt-1.5 text-[clamp(42px,5vw,64px)] leading-[1.02] text-[#F6F1E9]">
            {isEn ? "Store" : "Tienda"}
          </h1>

          {/* Big Main Galene Ring with Side-to-Side Horizon at exact 12.3% feet */}
          <div className="relative my-3 flex w-full justify-center overflow-hidden" aria-hidden="true">
            <div className="relative w-[240px] sm:w-[320px]">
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
                  filter:
                    "drop-shadow(0 -8px 22px rgba(233,205,146,0.52))",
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

          <p className="mx-auto mt-2 max-w-[540px] text-[15px] leading-relaxed text-[#E9CD92]">
            {isEn
              ? "Made in Colombia and curated objects for the night."
              : "Hecho en Colombia y objetos elegidos para tu noche."}
          </p>
        </section>
        {/* Dedicated Text-Free Shadow Transition from Midnight Blue (#1F2340) to Marfil (#F6F1E9) */}
        <div
          className="h-9 w-full"
          aria-hidden="true"
          style={{
            background:
              "linear-gradient(180deg, #1F2340 0%, #464E6D 36%, #A8AAB8 72%, #E6E0D6 90%, #F6F1E9 100%)",
          }}
        />
      </div>

      {/* Featured Latest Product Open Preview (no top badge, no Ver producto button, seam cart icon, huge right-aligned price) */}
      {featured ? (
        <section className="group mb-8 overflow-hidden rounded-[26px] bg-[#1F2340] text-[#F6F1E9] shadow-[0_18px_42px_rgba(31,35,64,0.18)] transition-transform duration-300 hover:-translate-y-0.5">
          {featured.external ? (
            <a
              href={featured.href}
              target="_blank"
              rel="noopener noreferrer"
              className="grid items-stretch text-inherit no-underline md:grid-cols-12"
            >
              <div className="relative min-h-[220px] overflow-hidden bg-[#181B33] md:col-span-5">
                {featured.images[0] ? (
                  <Image
                    src={featured.images[0]}
                    alt={featured.name}
                    fill
                    unoptimized
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background:
                        "radial-gradient(ellipse at 32% 30%, #4E5E76, #1B203B 74%)",
                    }}
                  />
                )}
              </div>
              <div className="relative flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
                <div>
                  <p className="ma-cap m-0 text-[#E9CD92]">La Selección</p>
                  <h2 className="ma-serif m-0 mt-2 text-[clamp(26px,3.2vw,36px)] leading-[1.08] text-[#F6F1E9]">
                    {featured.name}
                  </h2>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#C9CFD6]">
                    {featured.subline}
                  </p>
                </div>
                <div className="mt-6 flex justify-end">
                  <span
                    className="ma-serif text-[34px] leading-none text-[#F6F1E9]"
                    style={{ textShadow: "0 3px 14px rgba(0,0,0,0.45)" }}
                  >
                    {formatCompactPrice(featured.priceLabel)}
                  </span>
                </div>
              </div>
            </a>
          ) : (
            <Link
              href={featured.href}
              className="grid items-stretch text-inherit no-underline md:grid-cols-12"
            >
              <div className="relative min-h-[220px] overflow-hidden bg-[#181B33] md:col-span-5">
                {featured.images[0] ? (
                  <Image
                    src={featured.images[0]}
                    alt={featured.name}
                    fill
                    unoptimized
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background:
                        "radial-gradient(ellipse at 32% 30%, #4E5E76, #1B203B 74%)",
                    }}
                  />
                )}
              </div>
              <div className="relative flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
                <span
                  aria-hidden="true"
                  className="absolute -top-5 right-6 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E9CD92] bg-[#1F2340] text-[#E9CD92] shadow-[0_8px_20px_rgba(0,0,0,0.35)] md:right-8 md:top-6"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                </span>
                <div>
                  <p className="ma-cap m-0 text-[#E9CD92]">
                    {featured.badge === "atelier"
                      ? "Galene Atelier"
                      : featured.badge === "paquete"
                        ? isEn
                          ? "Night bundle"
                          : "Paquete de noche"
                        : "La Selección"}
                  </p>
                  <h2 className="ma-serif m-0 mt-2 pr-12 text-[clamp(26px,3.2vw,36px)] leading-[1.08] text-[#F6F1E9]">
                    {featured.name}
                  </h2>
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#C9CFD6]">
                    {featured.subline}
                  </p>
                </div>
                <div className="mt-6 flex justify-end">
                  <span
                    className="ma-serif text-[34px] leading-none text-[#F6F1E9]"
                    style={{ textShadow: "0 3px 14px rgba(0,0,0,0.45)" }}
                  >
                    {formatCompactPrice(featured.priceLabel)}
                  </span>
                </div>
              </div>
            </Link>
          )}
        </section>
      ) : null}

      <div className="dd-row mt-7">
        <FilterDropdown
          title={isEn ? "Collection" : "Colección"}
          value={collection}
          defaultValue="all"
          onChange={(v) => setCollection(v as "all" | "atelier" | "seleccion" | "paquete")}
          options={[
            { value: "all", label: isEn ? "All" : "Todo" },
            { value: "atelier", label: "Galene Atelier" },
            { value: "paquete", label: isEn ? "Bundles" : "Paquetes" },
            { value: "seleccion", label: "La Selección" },
          ]}
        />
        <FilterDropdown
          title={isEn ? "Category" : "Categoría"}
          value={category}
          defaultValue="all"
          onChange={setCategory}
          options={[
            { value: "all", label: isEn ? "All" : "Todo" },
            { value: "physical", label: isEn ? "Objects" : "Objetos" },
            { value: "bundle", label: isEn ? "Bundles" : "Paquetes" },
            { value: "access", label: isEn ? "Access" : "Acceso" },
            { value: "subscription", label: isEn ? "Membership" : "Membresía" },
            { value: "partner", label: isEn ? "Partners" : "Aliados" },
          ]}
        />
        <span className="ma-meta dd-desktop-only ml-1.5">
          {filtered.length}{" "}
          {isEn
            ? filtered.length === 1
              ? "product"
              : "products"
            : filtered.length === 1
              ? "producto"
              : "productos"}
        </span>
        <span className="dd-desktop-only flex-1" />
        <FilterDropdown
          title={isEn ? "Sort" : "Ordenar"}
          value={sortBy}
          defaultValue="featured"
          align="right"
          onChange={(v) => setSortBy(v as "featured" | "price_asc" | "price_desc")}
          options={[
            { value: "featured", label: isEn ? "Featured" : "Destacados" },
            { value: "price_asc", label: isEn ? "Price: low to high" : "Menor precio" },
            { value: "price_desc", label: isEn ? "Price: high to low" : "Mayor precio" },
          ]}
        />
      </div>

      {gridItems.length === 0 && !featured ? (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          {isEn
            ? "No products match these filters."
            : "No hay productos que coincidan con los filtros."}
        </div>
      ) : gridItems.length > 0 ? (
        <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4">
          {gridItems.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      ) : null}

      <p className="ma-meta mt-6">
        {isEn
          ? "Hover over a product to preview another photo and shop. La Selección items are purchased on each partner brand's store; Galene may earn a commission."
          : "Pasa el cursor por un producto para ver otra foto y comprar. Los de La Selección se compran en la tienda de cada marca; Galene puede recibir una comisión."}
      </p>
    </div>
  );
}
