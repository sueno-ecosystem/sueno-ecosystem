"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";

type ScreenIndex = 0 | 1 | 2 | 3 | 4;

interface ScreenMeta {
  id: ScreenIndex;
  tone: "breathe" | "journal" | "home" | "learn" | "community";
  pillEs: string;
  pillEn: string;
  labelEs: string;
  labelEn: string;
}

const SCREENS: readonly ScreenMeta[] = [
  {
    id: 0,
    tone: "breathe",
    pillEs: "Respirar",
    pillEn: "Breathe",
    labelEs: "Respiración guiada",
    labelEn: "Guided breathing",
  },
  {
    id: 1,
    tone: "journal",
    pillEs: "Diario",
    pillEn: "Journal",
    labelEs: "Diario de las 4am",
    labelEn: "The 4am Journal",
  },
  {
    id: 2,
    tone: "home",
    pillEs: "Inicio",
    pillEn: "Home",
    labelEs: "Pantalla de inicio",
    labelEn: "Home screen",
  },
  {
    id: 3,
    tone: "learn",
    pillEs: "Aprende",
    pillEn: "Learn",
    labelEs: "Lecciones breves",
    labelEn: "Short lessons",
  },
  {
    id: 4,
    tone: "community",
    pillEs: "Comunidad",
    pillEn: "Community",
    labelEs: "Podcast y Atelier",
    labelEn: "Podcast and Atelier",
  },
] as const;

function MiniDock({
  active,
  isEn,
}: {
  active: ScreenMeta["tone"];
  isEn: boolean;
}) {
  const items: { key: ScreenMeta["tone"]; label: string }[] = [
    { key: "home", label: isEn ? "Home" : "Inicio" },
    { key: "journal", label: isEn ? "Journal" : "Diario" },
    { key: "learn", label: isEn ? "Learn" : "Aprende" },
    { key: "community", label: isEn ? "Circle" : "Círculo" },
  ];

  return (
    <div className="v3-sc-dock" aria-hidden="true">
      {items.map((item) => (
        <span
          key={item.key}
          className={`v3-sc-dock-item ${active === item.key ? "is-on" : ""}`}
        >
          <span className="v3-sc-dock-dot" />
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

function renderScreenContent(tone: ScreenMeta["tone"], isEn: boolean): ReactNode {
  if (tone === "breathe") {
    return (
      <>
        <div className="v3-sc-top">
          <span className="v3-sc-eyebrow">
            {isEn ? "Breathing" : "Respiración"}
          </span>
          <span className="v3-sc-meta">1 min</span>
        </div>

        <div className="v3-sc-breath-wrap">
          <div className="v3-sc-breath-ring">
            <div className="v3-sc-breath-core">
              <span className="v3-sc-breath-rhythm">4 · 4 · 6</span>
            </div>
          </div>
          <p className="v3-sc-serif-sm">
            {isEn ? "Breathe in slowly" : "Inhala despacio"}
          </p>
          <p className="v3-sc-body">
            {isEn
              ? "Let your nervous system settle before closing your eyes again."
              : "Baja el ritmo del cuerpo antes de volver a cerrar los ojos."}
          </p>
        </div>

        <div className="v3-sc-stat-row">
          <div className="v3-sc-stat">
            <span>{isEn ? "Inhale" : "Inhala"}</span>
            <strong>4 s</strong>
          </div>
          <div className="v3-sc-stat">
            <span>{isEn ? "Exhale" : "Exhala"}</span>
            <strong>6 s</strong>
          </div>
        </div>

        <MiniDock active="breathe" isEn={isEn} />
      </>
    );
  }

  if (tone === "journal") {
    return (
      <>
        <div className="v3-sc-top">
          <span className="v3-sc-eyebrow">
            {isEn ? "The 4am Journal" : "Diario de las 4am"}
          </span>
          <span className="v3-sc-meta">{isEn ? "Local" : "Privado"}</span>
        </div>

        <p className="v3-sc-serif-sm">
          {isEn
            ? "What are you carrying tonight?"
            : "¿Qué estás cargando esta noche?"}
        </p>
        <p className="v3-sc-tiny">
          {isEn
            ? "Stays only on this phone · never uploaded"
            : "Se queda solo en este teléfono · nunca se sube"}
        </p>

        <div className="v3-sc-journal-box">
          <p>
            {isEn
              ? "Thoughts that feel lighter once written down..."
              : "Pensamientos que hoy pesan menos al escribirlos..."}
          </p>
        </div>

        <div className="v3-sc-chip-row">
          <span className="v3-sc-chip">{isEn ? "Awake" : "Despierta"}</span>
          <span className="v3-sc-chip">{isEn ? "Restless" : "Inquieta"}</span>
          <span className="v3-sc-chip is-gold">
            {isEn ? "Calm" : "En calma"}
          </span>
        </div>

        <MiniDock active="journal" isEn={isEn} />
      </>
    );
  }

  if (tone === "home") {
    return (
      <>
        <div className="v3-sc-home-head">
          <span className="v3-sc-wordmark">GALENE</span>
          <svg
            width="42"
            height="24"
            viewBox="0 0 34 20"
            aria-hidden="true"
            className="v3-sc-logo"
          >
            <path
              d="M1 12h8M25 12h8"
              stroke="#C9CFD6"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M9 12a8 8 0 0 1 16 0"
              fill="none"
              stroke="#B8893E"
              strokeWidth="1.4"
            />
            <path
              d="M1 17h32"
              stroke="#C9CFD6"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="v3-sc-home-hero">
          <p className="v3-sc-serif-lg">
            {isEn
              ? "You are awake. That is okay."
              : "Estás despierta. Está bien."}
          </p>
          <p className="v3-sc-body">
            {isEn
              ? "Waking up is not taking years off your life."
              : "Despertarte no te está quitando años."}
          </p>
        </div>

        <div className="v3-sc-actions">
          <span className="v3-sc-btn is-gold">
            {isEn ? "Write in journal" : "Escribir en el diario"}
          </span>
          <span className="v3-sc-btn">
            {isEn ? "Breathe 1 min" : "Respirar 1 min"}
          </span>
        </div>

        <div className="v3-sc-tonight">
          <span className="v3-sc-tiny-cap">
            {isEn ? "Tonight" : "Esta noche"}
          </span>
          <span className="v3-sc-tonight-title">
            {isEn ? "4am guide · 4 min" : "Guía de las 4am · 4 min"}
          </span>
        </div>

        <MiniDock active="home" isEn={isEn} />
      </>
    );
  }

  if (tone === "learn") {
    return (
      <>
        <div className="v3-sc-top">
          <span className="v3-sc-eyebrow">{isEn ? "Learn" : "Aprende"}</span>
          <span className="v3-sc-meta">{isEn ? "No noise" : "Sin ruido"}</span>
        </div>

        <div className="v3-sc-lesson-hero">
          <span className="v3-sc-tiny-cap is-gold-text">
            {isEn ? "Physiology" : "Fisiología"}
          </span>
          <p className="v3-sc-serif-sm">
            {isEn
              ? "Why you wake up at 4am"
              : "Por qué despiertas a las 4am"}
          </p>
          <div className="v3-sc-lesson-foot">
            <span>{isEn ? "4 min · video" : "4 min · video"}</span>
            <span className="v3-sc-play" aria-hidden="true">
              ▶
            </span>
          </div>
        </div>

        <div className="v3-sc-list-card">
          <span className="v3-sc-tiny-cap">{isEn ? "Next" : "Siguiente"}</span>
          <p className="v3-sc-list-title">
            {isEn
              ? "Morning light and circadian rhythm · 3 min"
              : "Luz natural y ritmo circadiano · 3 min"}
          </p>
        </div>

        <div className="v3-sc-list-card">
          <p className="v3-sc-list-title">
            {isEn
              ? "Evening warmth and calm transitions · 5 min"
              : "Temperatura y calma antes de dormir · 5 min"}
          </p>
        </div>

        <MiniDock active="learn" isEn={isEn} />
      </>
    );
  }

  return (
    <>
      <div className="v3-sc-top">
        <span className="v3-sc-eyebrow">
          {isEn ? "Community" : "Comunidad"}
        </span>
        <span className="v3-sc-meta">4am</span>
      </div>

      <div className="v3-sc-pod-card">
        <span className="v3-sc-tiny-cap is-gold-text">
          {isEn ? "Podcast · Ep. 12" : "Podcast · Ep. 12"}
        </span>
        <p className="v3-sc-serif-sm is-italic">
          {isEn
            ? "“I tried it for 21 nights.”"
            : "“Lo probé durante 21 noches.”"}
        </p>
        <span className="v3-sc-meta">24 min</span>
      </div>

      <div className="v3-sc-atelier-card">
        <span className="v3-sc-tiny-cap">Galene Atelier</span>
        <p className="v3-sc-list-title">
          {isEn
            ? "Silk eye mask · Handmade in Colombia"
            : "Antifaz de seda · Hecho en Colombia"}
        </p>
      </div>

      <MiniDock active="community" isEn={isEn} />
    </>
  );
}

export function AppShowcaseV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState<ScreenIndex>(2);
  const [interacted, setInteracted] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let cancelled = false;
    let timerId: number | null = null;

    const revealAfterDecode = async () => {
      const img = el.querySelector<HTMLImageElement>(".v3-top-ring-img");
      const ready =
        img && typeof img.decode === "function"
          ? img.decode().catch(() => {})
          : Promise.resolve();

      await Promise.race([
        ready,
        new Promise<void>((resolve) => {
          timerId = window.setTimeout(() => {
            timerId = null;
            resolve();
          }, 180);
        }),
      ]);

      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }

      if (!cancelled) {
        setRevealed(true);
      }
    };

    if (typeof IntersectionObserver === "undefined") {
      void revealAfterDecode();
      return () => {
        cancelled = true;
        if (timerId !== null) clearTimeout(timerId);
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void revealAfterDecode();
        }
      },
      { rootMargin: "120px 0px", threshold: 0.15 }
    );
    io.observe(el);

    return () => {
      cancelled = true;
      io.disconnect();
      if (timerId !== null) clearTimeout(timerId);
    };
  }, []);

  const ringRot = `${(activeIndex - 2) * 32}deg`;

  const handleSelect = (id: ScreenIndex) => {
    setActiveIndex(id);
    setInteracted(true);
  };

  return (
    <section
      id="v3app"
      ref={sectionRef}
      data-section="app"
      className={`v3-app ${revealed ? "is-revealed" : ""}`}
    >
      <p className="v3-pill v3-app-kicker">
        {isEn
          ? "The 4am Journal · a Galene journal"
          : "Diario de las 4am · un diario de Galene"}
      </p>
      <h2 className="v3-h2 v3-app-title">
        {isEn ? "For when you wake up." : "Para cuando te despiertas."}
      </h2>

      <div className="v3-app-stage">
        <div
          className="v3-app-fan"
          role="group"
          aria-label={isEn ? "Galene app screens" : "Pantallas de la app de Galene"}
        >
          {SCREENS.map((screen) => {
            let offset = screen.id - activeIndex;
            if (offset > 2) offset -= 5;
            if (offset < -2) offset += 5;
            const isCenter = offset === 0;

            return (
              <button
                key={screen.id}
                type="button"
                data-offset={offset}
                aria-pressed={isCenter}
                aria-label={isEn ? screen.labelEn : screen.labelEs}
                onClick={() => handleSelect(screen.id)}
                className={`v3-app-card ${isCenter ? "is-center" : ""}`}
              >
                <div
                  className="v3-app-card-screen"
                  data-tone={screen.tone}
                >
                  {renderScreenContent(screen.tone, isEn)}
                </div>
              </button>
            );
          })}
        </div>

        {/* 4K 2D top-view Galene ring overposed cleanly ON TOP of the fanned app screens */}
        <div
          aria-hidden="true"
          className="v3-top-ring-overlay"
          style={
            {
              "--ring-rot": ringRot,
              "--ring-scale": interacted ? "1.02" : "1",
            } as CSSProperties
          }
        >
          <div className="v3-top-ring-orbit">
            <Image
              src="/brand/galene-ring-top.webp"
              alt=""
              width={3840}
              height={3840}
              unoptimized
              decoding="async"
              className="v3-top-ring-img"
            />
          </div>
        </div>
      </div>

      <div
        className="v3-app-pills"
        role="group"
        aria-label={isEn ? "App sections" : "Secciones de la app"}
      >
        {SCREENS.map((screen) => (
          <button
            key={screen.id}
            type="button"
            aria-pressed={activeIndex === screen.id}
            onClick={() => handleSelect(screen.id)}
            className={`v3-pill v3-app-pill ${
              activeIndex === screen.id ? "is-active" : ""
            }`}
          >
            {isEn ? screen.pillEn : screen.pillEs}
          </button>
        ))}
      </div>
    </section>
  );
}
