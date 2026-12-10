"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

const GENERATIONS = [
  {
    name: "Aura",
    note: "[Foto archivo: sus manos]",
    alt: "Retrato de Aura, placeholder",
    bg: "radial-gradient(ellipse at 40% 30%, #5A6B7E, #1F2340 75%)",
    delay: "0.2s",
  },
  {
    name: "Claudia Clemencia",
    note: "[Foto: al amanecer]",
    alt: "Retrato de Claudia Clemencia, placeholder",
    bg: "radial-gradient(ellipse at 50% 30%, #C9CFD6, #5A6B7E 60%, #1F2340 100%)",
    delay: "1.6s",
  },
  {
    name: "Natalia",
    note: "[Foto: seda y lino]",
    alt: "Retrato de Natalia, placeholder",
    bg: "radial-gradient(ellipse at 60% 30%, #F6F1E9, #C9CFD6 45%, #5A6B7E 100%)",
    delay: "3s",
  },
] as const;

export function GenerationsV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  const sectionRef = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);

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

  return (
    <section
      ref={sectionRef}
      data-ribbon="1"
      data-section="generations"
      className={`v3-generations ${on ? "on" : ""}`}
    >
      <h2 className="v3-h2 v3-gen-title">
        {isEn ? "Calm is also inherited." : "La calma también se hereda."}
      </h2>
      <p className="v3-gen-lead">
        {isEn
          ? "Galene means calm sea. Its story honors three generations of women."
          : "Galene es el mar en calma. Su historia honra a tres generaciones de mujeres."}
      </p>

      <div className="v3-gen-grid">
        {GENERATIONS.map((g) => (
          <div
            key={g.name}
            className="v3-gen-card gen"
            role="img"
            aria-label={g.alt}
            style={{ background: g.bg, animationDelay: g.delay }}
          >
            <span className="v3-pill v3-gen-pill">{g.name}</span>
            <span className="v3-gen-note">{g.note}</span>
          </div>
        ))}
      </div>

      <div aria-hidden="true" className="v3-lineage-wrap">
        <div className="v3-lineage-solid lin" />
        <div className="v3-lineage-dashed" />
      </div>
      <div className="v3-lineage-label-row">
        <p className="v3-pill v3-lineage-label">
          {isEn ? "And those yet to come" : "Y las que vienen"}
        </p>
      </div>
    </section>
  );
}
