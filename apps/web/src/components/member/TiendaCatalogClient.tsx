"use client";

import { useMemo, useState } from "react";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";

export interface StoreCatalogCard extends ProductCardItem {
  category: string;
  sortPrice: number;
}

export function TiendaCatalogClient({
  items,
}: {
  items: StoreCatalogCard[];
}) {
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
      <h1 className="ma-serif m-0 text-[clamp(44px,5vw,68px)] leading-[1.02]">Tienda</h1>
      <p className="mt-3 max-w-[600px] text-[#5A6B7E]">
        Lo que hacemos en Colombia, y lo que elegimos de otras marcas. Todo pensado para la noche.
      </p>

      <div className="dd-row mt-7">
        <FilterDropdown
          title="Colección"
          value={collection}
          defaultValue="all"
          onChange={(v) => setCollection(v as "all" | "atelier" | "seleccion" | "paquete")}
          options={[
            { value: "all", label: "Todo" },
            { value: "atelier", label: "Galene Atelier" },
            { value: "paquete", label: "Paquetes" },
            { value: "seleccion", label: "La Selección" },
          ]}
        />
        <FilterDropdown
          title="Categoría"
          value={category}
          defaultValue="all"
          onChange={setCategory}
          options={[
            { value: "all", label: "Todo" },
            { value: "physical", label: "Objetos" },
            { value: "bundle", label: "Paquetes" },
            { value: "access", label: "Acceso" },
            { value: "subscription", label: "Membresía" },
            { value: "partner", label: "Aliados" },
          ]}
        />
        <span className="ma-meta dd-desktop-only ml-1.5">
          {filtered.length} {filtered.length === 1 ? "producto" : "productos"}
        </span>
        <span className="dd-desktop-only flex-1" />
        <FilterDropdown
          title="Ordenar"
          value={sortBy}
          defaultValue="featured"
          align="right"
          onChange={(v) => setSortBy(v as "featured" | "price_asc" | "price_desc")}
          options={[
            { value: "featured", label: "Destacados" },
            { value: "price_asc", label: "Menor precio" },
            { value: "price_desc", label: "Mayor precio" },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="ma-card mt-8 text-center text-sm text-[#5A6B7E]">
          No hay productos que coincidan con los filtros.
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4">
          {filtered.map((item) => (
            <ProductCard key={item.id} item={item} />
          ))}
        </div>
      )}

      <p className="ma-meta mt-6">
        Pasa el cursor por un producto para ver otra foto y comprar. Los de La Selección se compran
        en la tienda de cada marca; Galene puede recibir una comisión.
      </p>
    </div>
  );
}
