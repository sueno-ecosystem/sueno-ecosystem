"use client";

import { useMemo, useState } from "react";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";
import { RingIntro } from "@/components/shared/RingIntro";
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

  return (
    <div>
      {/* Midnight Hero with Main Galene Ring on Horizon + Centered Editorial Title */}
      <section className="ma-night mb-9 rounded-[28px] px-6 pb-8 pt-6 text-center text-[#F6F1E9] shadow-[0_20px_48px_rgba(31,35,64,0.18)]">
        <div className="mx-auto max-w-[200px]">
          <RingIntro maxWidth={200} />
        </div>
        <p className="ma-cap m-0 mt-3 text-[#E9CD92]">
          {isEn ? "Atelier & Curated" : "Atelier y Selección"}
        </p>
        <h1 className="ma-serif m-0 mt-1.5 text-[clamp(42px,5vw,64px)] leading-[1.02] text-[#F6F1E9]">
          {isEn ? "Store" : "Tienda"}
        </h1>
        <p className="mx-auto mt-3 max-w-[540px] text-[15px] leading-relaxed text-[#C9CFD6]">
          {isEn
            ? "What we craft in Colombia, and what we curate from partner brands. Everything designed for the night."
            : "Lo que hacemos en Colombia, y lo que elegimos de otras marcas. Todo pensado para la noche."}
        </p>
      </section>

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

      {filtered.length === 0 ? (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          {isEn
            ? "No products match these filters."
            : "No hay productos que coincidan con los filtros."}
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4">
          {filtered.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <p className="ma-meta mt-6">
        {isEn
          ? "Hover over a product to preview another photo and shop. La Selección items are purchased on each partner brand's store; Galene may earn a commission."
          : "Pasa el cursor por un producto para ver otra foto y comprar. Los de La Selección se compran en la tienda de cada marca; Galene puede recibir una comisión."}
      </p>
    </div>
  );
}
