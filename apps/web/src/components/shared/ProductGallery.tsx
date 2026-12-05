"use client";

import { useRef, useState } from "react";

export interface GallerySlide {
  id?: string;
  url?: string | null;
  alt: string;
  tone?: "t1" | "t2" | "t3";
}

export function ProductGallery({
  slides,
  initialIndex = 0,
}: {
  slides: GallerySlide[];
  initialIndex?: number;
}) {
  const safeSlides: GallerySlide[] =
    slides.length > 0
      ? slides
      : [{ alt: "Imagen de producto", tone: "t1" }];

  const clampedInitial =
    initialIndex >= 0 && initialIndex < safeSlides.length ? initialIndex : 0;
  const [index, setIndex] = useState(clampedInitial);
  const [origin, setOrigin] = useState("50% 50%");
  const touchStartX = useRef<number | null>(null);

  const count = safeSlides.length;
  const active = safeSlides[index] ?? safeSlides[0];

  function prev() {
    setIndex((i) => (i - 1 + count) % count);
  }

  function next() {
    setIndex((i) => (i + 1) % count);
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setOrigin(`${x}% ${y}%`);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 36) return;
    if (delta < 0) next();
    else prev();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (count <= 1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
  }

  return (
    <div>
      <div
        className="gal-main"
        tabIndex={0}
        role="region"
        aria-label="Galería de producto"
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setOrigin("50% 50%")}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onKeyDown={handleKeyDown}
      >
        <div
          className={`gal-img ${
            !active.url ? `ma-thumb ma-thumb-art ${active.tone ?? "t1"}` : ""
          }`}
          style={{ transformOrigin: origin }}
        >
          {active.url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={active.url} alt={active.alt} />
          ) : (
            <span className="ma-thumb-moon" aria-hidden="true" />
          )}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              className="gal-nav"
              style={{ left: 14 }}
              onClick={prev}
              aria-label="Foto anterior"
            >
              ‹
            </button>
            <button
              type="button"
              className="gal-nav"
              style={{ right: 14 }}
              onClick={next}
              aria-label="Foto siguiente"
            >
              ›
            </button>
            <span className="gal-counter" aria-live="polite">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="gal-thumbs">
          {safeSlides.map((slide, idx) => (
            <button
              key={`${slide.url ?? slide.tone ?? "s"}-${idx}`}
              type="button"
              className={idx === index ? "on" : ""}
              aria-label={`Foto ${idx + 1} de ${count}`}
              aria-pressed={idx === index}
              onClick={() => setIndex(idx)}
            >
              {slide.url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={slide.url}
                  alt=""
                  className="h-full w-full rounded-[13px] object-cover"
                />
              ) : (
                <div
                  className={`ma-thumb ma-thumb-art h-full w-full rounded-[13px] ${
                    slide.tone ?? "t1"
                  }`}
                >
                  <span className="ma-thumb-moon" aria-hidden="true" />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
