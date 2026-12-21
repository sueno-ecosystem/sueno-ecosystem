"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

// Each gap is 60/1200 = 5.00% wide; ring feet span 68.6% of galene-ring.webp -> ring width = 7.333%
// Baseline y = 110/170 = 64.706%; ring bottom-of-feet sits at 87.7% of ring height (aspect 1670/975)
const ARCH_SLOTS = [
  { id: 0, leftPct: 18.892, lineDelay: "0.00s", jointDelay: "0.55s" },
  { id: 1, leftPct: 35.483, lineDelay: "0.45s", jointDelay: "1.00s" },
  { id: 2, leftPct: 52.075, lineDelay: "0.90s", jointDelay: "1.45s" },
  { id: 3, leftPct: 68.667, lineDelay: "1.35s", jointDelay: "1.90s" },
  { id: 4, leftPct: 85.258, lineDelay: "1.80s", jointDelay: "2.35s" },
] as const;

const STAGES = [
  { labelEs: "Adolescencia", labelEn: "Teens", left: "18.889%", row: "top" },
  { labelEs: "Embarazo", labelEn: "Pregnancy", left: "35.481%", row: "bottom" },
  { labelEs: "Perimenopausia", labelEn: "Perimenopause", left: "52.074%", row: "top" },
  { labelEs: "Menopausia", labelEn: "Menopause", left: "68.667%", row: "bottom" },
  { labelEs: "Los 80", labelEn: "Your 80s", left: "85.259%", row: "top" },
] as const;

export function NightsTimelineV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  const sectionRef = useRef<HTMLElement>(null);
  const touchedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [on, setOn] = useState(false);
  const [bridged, setBridged] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const prewarmRings = () => {
      const imgs = el.querySelectorAll<HTMLImageElement>(".v3-life-ring-img");
      imgs.forEach((img) => {
        if (typeof img.decode === "function") {
          void img.decode().catch(() => {});
        }
      });
    };

    const triggerSoon = () => {
      prewarmRings();
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (!touchedRef.current) {
          setBridged(true);
        }
      }, 1600);
    };

    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => {
        setOn(true);
        triggerSoon();
      });
      return () => {
        cancelAnimationFrame(raf);
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setOn(true);
          io.disconnect();
          triggerSoon();
        }
      },
      { rootMargin: "160px 0px", threshold: 0.2 }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const showBefore = () => {
    touchedRef.current = true;
    setTouched(true);
    setBridged(false);
  };

  const showAfter = () => {
    touchedRef.current = true;
    setTouched(true);
    setBridged(true);
  };

  return (
    <section
      ref={sectionRef}
      data-section="nights"
      className={`v3-nights ${on ? "on" : ""}`}
    >
      <div className="v3-nights-inner">
        <div className="v3-nights-head">
          <div>
            <h2 className="v3-h2 v3-nights-title">
              {isEn
                ? "A long life is about 30,000 nights."
                : "Una vida larga son unas 30.000 noches."}
            </h2>
            <p className="v3-nights-lead">
              {isEn
                ? "Some chapters break your sleep. Galene is the bridge back to calm, in every one."
                : "Algunas etapas rompen el sueño. Galene es el puente para volver a la calma, en cada una."}
            </p>
          </div>
          <div
            role="group"
            aria-label={isEn ? "Compare" : "Comparar"}
            className="v3-nights-toggle"
          >
            <button
              type="button"
              onClick={showBefore}
              aria-pressed={!bridged}
              className={`v3-toggle-btn ${!bridged ? "is-active" : ""}`}
            >
              {isEn ? "Without calm" : "Sin calma"}
            </button>
            <button
              type="button"
              onClick={showAfter}
              aria-pressed={bridged}
              className={`v3-toggle-btn ${bridged ? "is-active" : ""}`}
            >
              {isEn ? "With Galene" : "Con Galene"}
            </button>
          </div>
        </div>

        <div
          className={`v3-life ${bridged ? "bridged" : ""} ${touched ? "life-still" : ""}`}
        >
          <div className="v3-life-endpoints">
            <span>{isEn ? "First night" : "Primera noche"}</span>
            <span>{isEn ? "Night 30,000" : "Noche 30.000"}</span>
          </div>

          <div className="v3-life-stage-wrap">
            <svg viewBox="0 0 1200 170" aria-hidden="true" className="v3-life-svg">
              {/* White horizon line segments (behind the rings) */}
              <path
                d="M40.0 110H196.7M256.7 110H395.8M455.8 110H594.9M654.9 110H794.0M854.0 110H993.1M1053.1 110H1160.0"
                stroke="#F6F1E9"
                strokeOpacity="0.85"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Baseline */}
              <path
                d="M40 144H1160"
                stroke="#C9CFD6"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>

            {/* GPU-composited real Galene 3D rings with upward shadow + dark Noche base joints */}
            <div aria-hidden="true" className="v3-life-rings-layer">
              {ARCH_SLOTS.map((slot) => (
                <div
                  key={slot.id}
                  className="v3-life-ring-slot"
                  style={{ left: `${slot.leftPct}%` }}
                >
                  <div
                    className="v3-life-ring-reveal"
                    style={{ transitionDelay: slot.lineDelay }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/galene-ring.webp"
                      alt=""
                      width={1670}
                      height={975}
                      decoding="async"
                      className="v3-life-ring-img"
                    />
                  </div>
                  <span
                    className="v3-life-joint v3-life-joint-l"
                    style={{ transitionDelay: slot.jointDelay }}
                  />
                  <span
                    className="v3-life-joint v3-life-joint-r"
                    style={{ transitionDelay: slot.jointDelay }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="v3-life-stages">
            {STAGES.map((stage) => (
              <span
                key={stage.labelEs}
                className={`v3-stage-label v3-stage-${stage.row}`}
                style={{ left: stage.left }}
              >
                {isEn ? stage.labelEn : stage.labelEs}
              </span>
            ))}
          </div>

          <p className="v3-life-caption">
            <span className="lifeNo">
              {isEn ? "Each chapter leaves a break." : "Cada etapa deja un corte."}
            </span>
            <span className="lifeYes">
              {isEn ? "The line continues. Night by night." : "La línea sigue. Noche a noche."}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
