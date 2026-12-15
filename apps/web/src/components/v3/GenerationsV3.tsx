"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

export interface PublicTestimonial {
  id: string;
  name: string;
  quoteEs: string;
  quoteEn: string;
  contextEs: string;
  contextEn: string;
  tone: string;
  imageUrl?: string | null;
}

const TONE_BACKGROUNDS: Record<string, string> = {
  noche: "radial-gradient(ellipse at 40% 28%, #5A6B7E, #1F2340 78%)",
  bruma: "radial-gradient(ellipse at 50% 25%, #8796A8, #3D4A63 58%, #1F2340 100%)",
  alba: "radial-gradient(ellipse at 60% 25%, #A5B0BD, #4D5C73 56%, #1F2340 100%)",
  piedra: "radial-gradient(ellipse at 35% 30%, #6E7E91, #2D3552 65%, #1F2340 100%)",
  pizarra: "radial-gradient(ellipse at 55% 28%, #7E8B9E, #333C5C 62%, #1F2340 100%)",
};

const DEFAULT_TESTIMONIES: readonly PublicTestimonial[] = [
  {
    id: "default-aura",
    name: "Aura",
    quoteEs: "Dejé de pelear con el reloj a las 4am. Volver a la calma cambió mis mañanas.",
    quoteEn: "I stopped fighting the clock at 4am. Coming back to calm changed my mornings.",
    contextEs: "Bogotá · 54 años",
    contextEn: "Bogotá · 54",
    tone: "noche",
  },
  {
    id: "default-claudia",
    name: "Claudia Clemencia",
    quoteEs: "Por primera vez sentí que alguien entendía el insomnio sin asustarme.",
    quoteEn: "For the first time I felt someone understood sleepless nights without scaring me.",
    contextEs: "Medellín · 48 años",
    contextEn: "Medellín · 48",
    tone: "bruma",
  },
  {
    id: "default-natalia",
    name: "Natalia",
    quoteEs: "Escribir lo que cargo en la madrugada me devuelve el silencio en minutos.",
    quoteEn: "Writing down what I carry in the quiet hours brings silence back within minutes.",
    contextEs: "Miami · 37 años",
    contextEn: "Miami · 37",
    tone: "alba",
  },
  {
    id: "default-mariana",
    name: "Mariana",
    quoteEs: "El antifaz de seda y el podcast ya son mi señal de que el día terminó.",
    quoteEn: "The silk mask and the podcast are now my quiet cue that the day is done.",
    contextEs: "Cali · 42 años",
    contextEn: "Cali · 42",
    tone: "piedra",
  },
  {
    id: "default-elena",
    name: "Elena",
    quoteEs: "Aquí no hay promesas milagrosas, solo compañía real para noches difíciles.",
    quoteEn: "No miracle promises here, just steady company through difficult nights.",
    contextEs: "New York · 51 años",
    contextEn: "New York · 51",
    tone: "pizarra",
  },
];

function formatQuote(text: string): string {
  const clean = text.trim();
  if (!clean) return "";
  if (
    (clean.startsWith("“") && clean.endsWith("”")) ||
    (clean.startsWith('"') && clean.endsWith('"'))
  ) {
    return clean;
  }
  return `“${clean}”`;
}

export function GenerationsV3({
  locale = "es",
  testimonials,
}: {
  locale?: Locale;
  testimonials?: PublicTestimonial[];
}) {
  const isEn = locale === "en";
  const sectionRef = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);

  const list =
    testimonials && testimonials.length > 0 ? testimonials : DEFAULT_TESTIMONIES;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setOn(true));
      return () => cancelAnimationFrame(raf);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);

    return () => io.disconnect();
  }, []);

  const renderSet = (duplicate: boolean) =>
    list.map((t) => {
      const quote = isEn ? t.quoteEn.trim() || t.quoteEs : t.quoteEs;
      const context = isEn ? t.contextEn.trim() || t.contextEs : t.contextEs;
      const bg = TONE_BACKGROUNDS[t.tone] ?? TONE_BACKGROUNDS.noche;

      return (
        <article
          key={`${duplicate ? "dup-" : ""}${t.id}`}
          aria-hidden={duplicate || undefined}
          className="v3-gen-card"
          style={{ background: bg }}
        >
          {t.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={t.imageUrl}
              alt={duplicate ? "" : t.name}
              className="v3-gen-photo"
              loading="lazy"
            />
          )}
          <span className="v3-pill v3-gen-pill">{t.name}</span>
          <div className="v3-gen-quote-wrap">
            <p className="v3-gen-quote">{formatQuote(quote)}</p>
            {context && <p className="v3-gen-context">{context}</p>}
          </div>
        </article>
      );
    });

  return (
    <section
      ref={sectionRef}
      data-ribbon="1"
      data-section="generations"
      className={`v3-generations ${on ? "on" : ""}`}
    >
      <div className="v3-gen-head">
        <h2 className="v3-h2 v3-gen-title">
          {isEn ? "Calm is also inherited." : "La calma también se hereda."}
        </h2>
        <p className="v3-gen-lead">
          {isEn
            ? "Stories from women learning to meet the night without fear."
            : "Historias de mujeres que vuelven a la calma, noche a noche."}
        </p>
      </div>

      <div
        className="v3-gen-marquee"
        role="region"
        aria-label={isEn ? "Community testimonies" : "Testimonios de la comunidad"}
      >
        <div className="v3-gen-track">
          <div className="v3-gen-group">{renderSet(false)}</div>
          <div className="v3-gen-group" aria-hidden="true">
            {renderSet(true)}
          </div>
        </div>
      </div>

      <div className="v3-gen-foot">
        <div aria-hidden="true" className="v3-lineage-wrap">
          <div className="v3-lineage-solid lin" />
          <div className="v3-lineage-dashed" />
        </div>
        <div className="v3-lineage-label-row">
          <p className="v3-pill v3-lineage-label">
            {isEn ? "And those yet to come" : "Y las que vienen"}
          </p>
        </div>
      </div>
    </section>
  );
}
