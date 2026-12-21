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

  return (
    <div>
      {/* Centered Marfil Editorial Header (matches Inicio & Comunidad) */}
      <section className="pt-2 text-center">
        <p className="ma-cap m-0 text-[#8A6528]">
          {isEn ? "Atelier & Curated" : "Atelier y Selección"}
        </p>
        <h1 className="ma-serif m-0 mt-1.5 text-[clamp(42px,5vw,64px)] leading-[1.02] text-[#1F2340]">
          {isEn ? "Store" : "Tienda"}
        </h1>
        <p className="mx-auto mt-3 max-w-[540px] text-[15px] leading-relaxed text-[#5A6B7E]">
          {isEn
            ? "What we craft in Colombia, and what we curate from partner brands. Everything designed for the night."
            : "Lo que hacemos en Colombia, y lo que elegimos de otras marcas. Todo pensado para la noche."}
        </p>
      </section>

      {/* Main Galene Ring with Side-to-Side Horizon at exact 12.3% feet */}
      <div className="relative my-7 flex w-full justify-center overflow-hidden" aria-hidden="true">
        <div className="relative w-[144px] sm:w-[176px]">
          <span
            className="pointer-events-none absolute bottom-[12.3%] right-[84.4%] -mb-[0.75px] h-[1.5px] w-[50vw]"
            style={{
              background: "linear-gradient(90deg, rgba(184,137,62,0.08), #8A6528)",
            }}
          />
          <Image
            src="/brand/galene-ring.webp"
            alt=""
            width={1670}
            height={975}
            unoptimized
            decoding="async"
            className="relative z-10 block h-auto w-full"
            style={{
              filter:
                "drop-shadow(0 -6px 16px rgba(233,205,146,0.45)) drop-shadow(0 -14px 28px rgba(184,137,62,0.22))",
            }}
          />
          <span
            className="pointer-events-none absolute bottom-[12.3%] left-[84.2%] -mb-[0.75px] h-[1.5px] w-[50vw]"
            style={{
              background: "linear-gradient(90deg, #8A6528, rgba(184,137,62,0.08))",
            }}
          />
        </div>
      </div>

      {/* Featured Latest Product Open Preview */}
      {featured ? (
        <section className="mb-8 overflow-hidden rounded-[26px] bg-[#1F2340] text-[#F6F1E9] shadow-[0_18px_42px_rgba(31,35,64,0.18)]">
          <div className="grid items-stretch md:grid-cols-12">
            <div className="relative min-h-[220px] bg-[#181B33] md:col-span-5">
              {featured.images[0] ? (
                <Image
                  src={featured.images[0]}
                  alt={featured.name}
                  fill
                  unoptimized
                  className="object-cover"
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
              <span className="ma-cap absolute left-4 top-4 rounded-full border border-[#E9CD92]/45 bg-[#1F2340]/80 px-3 py-1 text-[10px] text-[#E9CD92]">
                {isEn ? "Latest in store" : "Lo último en tienda"}
              </span>
            </div>
            <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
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
                <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
                  <h2 className="ma-serif m-0 text-[clamp(26px,3.2vw,36px)] leading-[1.08] text-[#F6F1E9]">
                    {featured.name}
                  </h2>
                  <span className="text-[16px] font-medium text-[#E9CD92]">
                    {featured.priceLabel}
                  </span>
                </div>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#C9CFD6]">
                  {featured.subline}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-end">
                {featured.external ? (
                  <a
                    href={featured.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-full border border-[#E9CD92]/55 px-5 py-2.5 text-[13px] font-medium text-[#E9CD92] transition hover:bg-[#E9CD92]/10"
                  >
                    {featured.ctaLabel}
                  </a>
                ) : (
                  <Link
                    href={featured.href}
                    className="inline-flex items-center rounded-full border border-[#E9CD92]/55 px-5 py-2.5 text-[13px] font-medium text-[#E9CD92] transition hover:bg-[#E9CD92]/10"
                  >
                    {isEn ? "Open preview →" : "Ver producto →"}
                  </Link>
                )}
              </div>
            </div>
          </div>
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
