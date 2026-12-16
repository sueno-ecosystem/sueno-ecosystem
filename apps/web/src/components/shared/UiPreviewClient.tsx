"use client";

import { useState } from "react";
import { MemberHeader } from "@/components/shared/MemberHeader";
import { RingIntro } from "@/components/shared/RingIntro";
import { FilterDropdown } from "@/components/shared/FilterDropdown";
import {
  ProductCard,
  type ProductCardItem,
} from "@/components/shared/ProductCard";
import {
  ProductGallery,
  type GallerySlide,
} from "@/components/shared/ProductGallery";
import { LikeButton } from "@/components/shared/LikeButton";

const DEMO_PRODUCTS: ProductCardItem[] = [
  {
    id: "p1",
    name: "Antifaz de seda",
    subline: "Hecho en Colombia",
    priceLabel: "[$__]",
    badge: "atelier",
    href: "/tienda",
    ctaLabel: "Comprar",
    images: [],
    tone: "t1",
    secondaryTone: "t3",
  },
  {
    id: "p2",
    name: "Infusión de noche",
    subline: "En [marca]",
    priceLabel: "[$__]",
    badge: "seleccion",
    href: "https://example.com",
    external: true,
    ctaLabel: "Ver en [marca] ↗",
    images: [],
    tone: "t3",
    secondaryTone: "t2",
  },
  {
    id: "p3",
    name: "Funda de almohada de seda",
    subline: "Hecho en Colombia",
    priceLabel: "[$__]",
    badge: "atelier",
    href: "/tienda",
    ctaLabel: "Comprar",
    images: [],
    tone: "t2",
    secondaryTone: "t1",
  },
  {
    id: "p4",
    name: "Magnesio en polvo",
    subline: "En [marca]",
    priceLabel: "[$__]",
    badge: "seleccion",
    href: "https://example.com",
    external: true,
    ctaLabel: "Ver en [marca] ↗",
    images: [],
    tone: "t3",
    secondaryTone: "t1",
  },
];

const DEMO_SLIDES: GallerySlide[] = [
  { alt: "Vista principal", tone: "t1" },
  { alt: "Detalle de seda", tone: "t2" },
  { alt: "Empaque", tone: "t3" },
  { alt: "Luz nocturna", tone: "t1" },
];

export function UiPreviewClient() {
  const [collection, setCollection] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("featured");
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="ma-pg">
      <MemberHeader active="tienda" firstName="Ana" storeEnabled isSignedIn />

      <main className="ma-wrap space-y-16 py-12">
        <header>
          <p className="ma-cap text-[#5A6B7E]">Preview only · Update 4 Design Standards</p>
          <h1 className="ma-serif mt-2 text-[clamp(38px,4.5vw,58px)] leading-[1.04]">
            Componentes compartidos
          </h1>
          <p className="mt-2 max-w-2xl text-[#5A6B7E]">
            MemberHeader, RingIntro, FilterDropdown, ProductCard, ProductGallery y LikeButton.
          </p>
        </header>

        {/* 1. RingIntro */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="ma-serif text-3xl">1. RingIntro</h2>
            <button
              type="button"
              onClick={() => setReplayKey((k) => k + 1)}
              className="ma-pill"
            >
              Repetir animación
            </button>
          </div>
          <div className="ma-night flex flex-col items-center overflow-hidden rounded-[26px] px-6 py-14">
            <RingIntro
              key={replayKey}
              maxWidth={360}
              quote="“Una noche a la vez.”"
              caption="Galene acompaña, no diagnostica"
            />
          </div>
        </section>

        {/* 2. FilterDropdown */}
        <section className="space-y-4">
          <h2 className="ma-serif text-3xl">2. FilterDropdown</h2>
          <p className="ma-meta">
            Prueba teclado (Enter, ↑/↓, Esc) y ancho móvil (≤800px: una sola fila, anchos iguales,
            punto dorado cuando no es el valor por defecto).
          </p>
          <div className="dd-row">
            <FilterDropdown
              title="Colección"
              value={collection}
              defaultValue="all"
              onChange={setCollection}
              options={[
                { value: "all", label: "Todo" },
                { value: "atelier", label: "Galene Atelier" },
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
                { value: "before_sleep", label: "Antes de dormir" },
                { value: "environment", label: "Ambiente" },
                { value: "clothes", label: "Ropa y telas" },
              ]}
            />
            <span className="ma-meta dd-desktop-only ml-1">4 productos</span>
            <span className="dd-desktop-only flex-1" />
            <FilterDropdown
              title="Ordenar"
              value={sort}
              defaultValue="featured"
              align="right"
              onChange={setSort}
              options={[
                { value: "featured", label: "Destacados" },
                { value: "newest", label: "Más recientes" },
                { value: "price_asc", label: "Menor precio" },
              ]}
            />
          </div>
        </section>

        {/* 3. ProductCard */}
        <section className="space-y-4">
          <h2 className="ma-serif text-3xl">3. ProductCard</h2>
          <p className="ma-meta">
            Hover para ver crossfade + zoom, puntos, CTA ascendente y luz dorada recorriendo el
            borde.
          </p>
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {DEMO_PRODUCTS.map((item) => (
              <ProductCard key={item.id} item={item} />
            ))}
          </div>
        </section>

        {/* 4. ProductGallery */}
        <section className="space-y-4">
          <h2 className="ma-serif text-3xl">4. ProductGallery</h2>
          <div className="max-w-lg">
            <ProductGallery slides={DEMO_SLIDES} />
          </div>
        </section>

        {/* 5. LikeButton */}
        <section className="space-y-4">
          <h2 className="ma-serif text-3xl">5. LikeButton (optimista)</h2>
          <div className="ma-card flex flex-wrap items-center gap-8">
            <div className="flex items-center gap-3">
              <span className="ma-meta">Miembro activo:</span>
              <LikeButton
                postId="demo-member"
                initialCount={14}
                initialLiked={false}
                canLike
                demoOnly
              />
            </div>
            <div className="flex items-center gap-3">
              <span className="ma-meta">Sin membresía:</span>
              <LikeButton
                postId="demo-guest"
                initialCount={14}
                initialLiked={false}
                canLike={false}
                demoOnly
              />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
