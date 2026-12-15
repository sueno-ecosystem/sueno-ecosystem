"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/i18n";

const RING_W = 88;
const RING_H = 51.4;
const RING_Y = 65;

const ARCH_PATHS = [
  { id: 0, d: "M196.7 110A30 30 0 0 1 256.7 110", cx: 226.7, x1: 196.7, x2: 256.7, glowDelay: "0.70s", lineDelay: "0.00s" },
  { id: 1, d: "M395.8 110A30 30 0 0 1 455.8 110", cx: 425.8, x1: 395.8, x2: 455.8, glowDelay: "1.25s", lineDelay: "0.55s" },
  { id: 2, d: "M594.9 110A30 30 0 0 1 654.9 110", cx: 624.9, x1: 594.9, x2: 654.9, glowDelay: "1.80s", lineDelay: "1.10s" },
  { id: 3, d: "M794.0 110A30 30 0 0 1 854.0 110", cx: 824.0, x1: 794.0, x2: 854.0, glowDelay: "2.35s", lineDelay: "1.65s" },
  { id: 4, d: "M993.1 110A30 30 0 0 1 1053.1 110", cx: 1023.1, x1: 993.1, x2: 1053.1, glowDelay: "2.90s", lineDelay: "2.20s" },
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

    const triggerSoon = () => {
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
      { threshold: 0.25 }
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

          <svg viewBox="0 0 1200 170" aria-hidden="true" className="v3-life-svg">
            <defs>
              <filter id="lifeRingShadow" x="-45%" y="-90%" width="190%" height="240%">
                <feDropShadow dx="0" dy="-5" stdDeviation="5.5" floodColor="#E9CD92" floodOpacity="0.62" />
                <feDropShadow dx="0" dy="-12" stdDeviation="12" floodColor="#B8893E" floodOpacity="0.38" />
              </filter>
              <filter id="lifeJointBlur" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="2.6" />
              </filter>
              {ARCH_PATHS.map((arc) => (
                <mask
                  key={`mask-${arc.id}`}
                  id={`lifeRingMask-${arc.id}`}
                  maskUnits="userSpaceOnUse"
                >
                  <path
                    className="lb"
                    pathLength={1}
                    style={{ transitionDelay: arc.lineDelay }}
                    d={arc.d}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="30"
                    strokeLinecap="butt"
                  />
                </mask>
              ))}
            </defs>

            {/* 1. White horizon line segments (behind the rings) */}
            <path
              d="M40.0 110H196.7M256.7 110H395.8M455.8 110H594.9M654.9 110H794.0M854.0 110H993.1M1053.1 110H1160.0"
              stroke="#F6F1E9"
              strokeOpacity="0.85"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />

            {/* 2. Real Galene 3D rings (/brand/galene-ring.webp) revealed & taken off along the arch */}
            {ARCH_PATHS.map((arc) => (
              <g key={`ring-${arc.id}`} filter="url(#lifeRingShadow)">
                <g mask={`url(#lifeRingMask-${arc.id})`}>
                  <image
                    href="/brand/galene-ring.webp"
                    x={arc.cx - RING_W / 2}
                    y={RING_Y}
                    width={RING_W}
                    height={RING_H}
                    preserveAspectRatio="xMidYMid meet"
                  />
                </g>
              </g>
            ))}

            {/* 3. Tight dark Noche blurred shadows in front of the two base joints */}
            <g filter="url(#lifeJointBlur)">
              {ARCH_PATHS.map((arc) => (
                <g
                  key={`joints-${arc.id}`}
                  className="lj"
                  style={{ transitionDelay: arc.glowDelay }}
                >
                  <ellipse cx={arc.x1} cy={110.5} rx={7} ry={4.5} fill="rgba(31, 35, 64, 0.94)" />
                  <ellipse cx={arc.x2} cy={110.5} rx={7} ry={4.5} fill="rgba(31, 35, 64, 0.94)" />
                </g>
              ))}
            </g>

            {/* Baseline */}
            <path
              d="M40 144H1160"
              stroke="#C9CFD6"
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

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
