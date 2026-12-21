"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";

type ScreenIndex = 0 | 1 | 2 | 3 | 4;
type ScreenTone = "profile" | "journal" | "home" | "community" | "store";

interface ScreenMeta {
  id: ScreenIndex;
  tone: ScreenTone;
  pillEs: string;
  pillEn: string;
  labelEs: string;
  labelEn: string;
}

const SCREENS: readonly ScreenMeta[] = [
  {
    id: 0,
    tone: "profile",
    pillEs: "Perfil",
    pillEn: "Profile",
    labelEs: "Ajustes y privacidad",
    labelEn: "Settings and privacy",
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
    labelEs: "Tu espacio en Galene",
    labelEn: "Your space in Galene",
  },
  {
    id: 3,
    tone: "community",
    pillEs: "Comunidad",
    pillEn: "Community",
    labelEs: "Comunidad y podcast",
    labelEn: "Community and podcast",
  },
  {
    id: 4,
    tone: "store",
    pillEs: "Tienda",
    pillEn: "Store",
    labelEs: "Atelier y La Selección",
    labelEn: "Atelier and La Selección",
  },
] as const;

const WAVE_BARS = [30, 58, 42, 74, 96, 62, 48, 86, 64, 44, 78, 52, 36, 56];

function DockIcon({ tone }: { tone: ScreenTone }) {
  if (tone === "home") {
    return (
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
    );
  }
  if (tone === "journal") {
    return (
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9" />
        <path d="M20 3v4" />
        <path d="M22 5h-4" />
      </svg>
    );
  }
  if (tone === "community") {
    return (
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 7v14" />
        <path d="M16 12h2" />
        <path d="M16 8h2" />
        <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
        <path d="M6 12h2" />
        <path d="M6 8h2" />
      </svg>
    );
  }
  if (tone === "store") {
    return (
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="5" />
      <path d="M20 21a8 8 0 0 0-16 0" />
    </svg>
  );
}

function MiniTopBar({ isEn }: { isEn: boolean }) {
  return (
    <div className="v3-sc-topbar" aria-hidden="true">
      <span className="v3-sc-wordmark">GALENE</span>
      <div className="v3-sc-topbar-right">
        <span className="v3-sc-locale-pill">{isEn ? "EN" : "ES"}</span>
        <span className="v3-sc-avatar">G</span>
      </div>
    </div>
  );
}

function MiniDock({ active, isEn }: { active: ScreenTone; isEn: boolean }) {
  const items: { key: ScreenTone; label: string }[] = [
    { key: "home", label: isEn ? "Home" : "Inicio" },
    { key: "journal", label: isEn ? "Journal" : "Diario" },
    { key: "community", label: isEn ? "Community" : "Comunidad" },
    { key: "store", label: isEn ? "Store" : "Tienda" },
    { key: "profile", label: isEn ? "Profile" : "Perfil" },
  ];

  return (
    <div className="v3-sc-pill-wrap" aria-hidden="true">
      <div className="v3-sc-pill-dock">
        {items.map((item) => (
          <span
            key={item.key}
            className={`v3-sc-pill-tab ${active === item.key ? "is-on" : ""}`}
          >
            <DockIcon tone={item.key} />
            <span className="v3-sc-pill-label">{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function renderScreenContent(tone: ScreenTone, isEn: boolean): ReactNode {
  if (tone === "home") {
    return (
      <>
        <MiniTopBar isEn={isEn} />
        <div className="v3-sc-scroll">
          <div className="v3-sc-greet">
            <span className="v3-sc-kicker">
              {isEn ? "YOUR SPACE IN GALENE" : "TU ESPACIO EN GALENE"}
            </span>
            <p className="v3-sc-serif-page">
              {isEn ? "Good evening." : "Buenas noches."}
            </p>
          </div>

          <div className="v3-sc-hero-night">
            <div className="v3-sc-ring-mark" aria-hidden="true">
              <div className="v3-sc-ring-top">
                <span className="v3-sc-ring-line" />
                <Image
                  src="/brand/galene-ring.webp"
                  alt=""
                  width={120}
                  height={60}
                  unoptimized
                  decoding="async"
                  className="v3-sc-ring-mini"
                />
                <span className="v3-sc-ring-line" />
              </div>
              <span className="v3-sc-ring-base" />
            </div>

            <span className="v3-sc-kicker is-gold">
              {isEn ? "WELCOME TO GALENE" : "BIENVENIDA A GALENE"}
            </span>
            <p className="v3-sc-serif-card">
              {isEn
                ? "A calm space to understand your nights."
                : "Un espacio tranquilo para entender tus noches."}
            </p>
            <p className="v3-sc-body-night">
              {isEn
                ? "Write what you carry in The 4am Journal or breathe for a minute."
                : "Escribe lo que cargas en el Diario de las 4am o respira un minuto."}
            </p>

            <div className="v3-sc-btn-row">
              <span className="v3-sc-night-btn is-gold">
                {isEn ? "4am Journal" : "Escribir en el diario"}
              </span>
              <span className="v3-sc-night-btn">
                {isEn ? "Breathe 1 min" : "Respirar 1 min"}
              </span>
            </div>
          </div>

          <div className="v3-sc-week-head">
            <span className="v3-sc-week-label">
              {isEn ? "This week" : "Esta semana"}
            </span>
          </div>
          <div className="v3-sc-paper-card">
            <span className="v3-sc-kicker">
              {isEn ? "WRITTEN BY GALENE" : "ESCRITO POR GALENE"}
            </span>
            <p className="v3-sc-card-title">
              {isEn
                ? "Why you wake up at 4am"
                : "Por qué despiertas a las 4am"}
            </p>
          </div>
        </div>
        <MiniDock active="home" isEn={isEn} />
      </>
    );
  }

  if (tone === "journal") {
    return (
      <>
        <MiniTopBar isEn={isEn} />
        <div className="v3-sc-scroll">
          <div className="v3-sc-page-row">
            <div>
              <span className="v3-sc-kicker">
                {isEn ? "PRIVATE · ON THIS PHONE" : "PRIVADO · EN ESTE TELÉFONO"}
              </span>
              <p className="v3-sc-serif-page">
                {isEn ? "4am Journal" : "Diario de las 4am"}
              </p>
            </div>
            <span className="v3-sc-dark-pill">
              {isEn ? "+ Write" : "+ Escribir"}
            </span>
          </div>

          <div className="v3-sc-dropdown">
            <span>
              <span className="v3-sc-drop-muted">
                {isEn ? "Filter: " : "Filtrar: "}
              </span>
              <strong>{isEn ? "All nights (3)" : "Todas las noches (3)"}</strong>
            </span>
            <span className="v3-sc-chevron" aria-hidden="true">▾</span>
          </div>

          <div className="v3-sc-paper-card v3-sc-entry">
            <div className="v3-sc-entry-head">
              <span className="v3-sc-entry-date">
                {isEn ? "Thu, 4:12 am" : "Jue, 4:12 am"}
              </span>
              <span className="v3-sc-mood-pill">
                {isEn ? "Calm" : "En calma"}
              </span>
            </div>
            <p className="v3-sc-entry-body">
              {isEn
                ? "Woke up thinking about tomorrow. Writing it down slowed my mind."
                : "Me desperté pensando en la reunión. Escribirlo aquí me bajó el ritmo."}
            </p>
            <div className="v3-sc-tag-row">
              <span className="v3-sc-tag">
                {isEn ? "Racing mind" : "Mente acelerada"}
              </span>
            </div>
          </div>

          <div className="v3-sc-paper-card v3-sc-entry">
            <div className="v3-sc-entry-head">
              <span className="v3-sc-entry-date">
                {isEn ? "Tue, 3:48 am" : "Mar, 3:48 am"}
              </span>
              <span className="v3-sc-mood-pill is-soft">
                {isEn ? "Awake" : "Despierta"}
              </span>
            </div>
            <p className="v3-sc-entry-body is-clamped">
              {isEn
                ? "Room felt warm, took a minute to breathe slowly."
                : "Hacía calor en el cuarto, respiré despacio un minuto."}
            </p>
          </div>
        </div>
        <MiniDock active="journal" isEn={isEn} />
      </>
    );
  }

  if (tone === "community") {
    return (
      <>
        <MiniTopBar isEn={isEn} />
        <div className="v3-sc-scroll">
          <div className="v3-sc-head-block">
            <p className="v3-sc-serif-page">
              {isEn ? "Community" : "Comunidad"}
            </p>
            <p className="v3-sc-lead">
              {isEn
                ? "Stories, essays, and podcast episodes for calm nights."
                : "Escritos, guías y episodios del podcast para volver a la calma."}
            </p>
          </div>

          <div className="v3-sc-drop-grid">
            <div className="v3-sc-dropdown is-compact">
              <span>
                <span className="v3-sc-drop-muted">{isEn ? "Type: " : "Tipo: "}</span>
                <strong>{isEn ? "All" : "Todo"}</strong>
              </span>
              <span className="v3-sc-chevron" aria-hidden="true">▾</span>
            </div>
            <div className="v3-sc-dropdown is-compact">
              <span>
                <span className="v3-sc-drop-muted">{isEn ? "Topic: " : "Tema: "}</span>
                <strong>{isEn ? "All" : "Todos"}</strong>
              </span>
              <span className="v3-sc-chevron" aria-hidden="true">▾</span>
            </div>
          </div>

          <div className="v3-sc-pod-night">
            <span className="v3-sc-kicker is-gold">
              {isEn ? "PODCAST · EP. 12 · 24 MIN" : "PODCAST · EP. 12 · 24 MIN"}
            </span>
            <p className="v3-sc-serif-pod">
              {isEn
                ? "“I tried it for 21 nights.”"
                : "“Lo probé durante 21 noches.”"}
            </p>
            <div className="v3-sc-wave" aria-hidden="true">
              {WAVE_BARS.map((h, i) => (
                <span
                  key={i}
                  className={`v3-sc-wave-bar ${i < 6 ? "is-gold" : ""}`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          <div className="v3-sc-paper-card">
            <span className="v3-sc-kicker">
              {isEn ? "WRITTEN BY GALENE" : "ESCRITO POR GALENE"}
            </span>
            <p className="v3-sc-card-title">
              {isEn
                ? "Morning light and circadian rhythm"
                : "Luz natural y ritmo circadiano"}
            </p>
          </div>
        </div>
        <MiniDock active="community" isEn={isEn} />
      </>
    );
  }

  if (tone === "store") {
    return (
      <>
        <MiniTopBar isEn={isEn} />
        <div className="v3-sc-scroll">
          <div className="v3-sc-head-block">
            <p className="v3-sc-serif-page">{isEn ? "Store" : "Tienda"}</p>
            <p className="v3-sc-lead">
              {isEn
                ? "What we make in Colombia, and what we curate for the night."
                : "Lo que hacemos en Colombia, y lo que elegimos de otras marcas."}
            </p>
          </div>

          <div className="v3-sc-dropdown">
            <span>
              <span className="v3-sc-drop-muted">
                {isEn ? "Collection: " : "Colección: "}
              </span>
              <strong>{isEn ? "Full store" : "Toda la tienda"}</strong>
            </span>
            <span className="v3-sc-chevron" aria-hidden="true">▾</span>
          </div>

          <div className="v3-sc-store-grid">
            <div className="v3-sc-store-card">
              <div className="v3-sc-swatch is-silk" aria-hidden="true" />
              <div className="v3-sc-store-meta">
                <span className="v3-sc-kicker is-luna">GALENE ATELIER</span>
                <p className="v3-sc-store-title">
                  {isEn ? "Silk eye mask" : "Antifaz de seda"}
                </p>
                <p className="v3-sc-store-sub">
                  {isEn ? "Handmade in Colombia" : "Hecho a mano en Colombia"}
                </p>
              </div>
            </div>

            <div className="v3-sc-store-card">
              <div className="v3-sc-swatch is-lamp" aria-hidden="true" />
              <div className="v3-sc-store-meta">
                <span className="v3-sc-kicker is-luna">LA SELECCIÓN</span>
                <p className="v3-sc-store-title">
                  {isEn ? "Warm 2200K lamp" : "Luz cálida 2200K"}
                </p>
                <p className="v3-sc-store-sub">
                  {isEn ? "Curated for night" : "Curado para la noche"}
                </p>
              </div>
            </div>
          </div>

          <div className="v3-sc-paper-card v3-sc-bundle-strip">
            <span className="v3-sc-kicker">
              {isEn ? "NIGHT BUNDLE" : "PAQUETE DE NOCHE"}
            </span>
            <p className="v3-sc-card-title">
              {isEn ? "Quiet evening essentials" : "Esenciales para la noche"}
            </p>
          </div>
        </div>
        <MiniDock active="store" isEn={isEn} />
      </>
    );
  }

  return (
    <>
      <MiniTopBar isEn={isEn} />
      <div className="v3-sc-scroll">
        <div className="v3-sc-prof-head">
          <span className="v3-sc-kicker">{isEn ? "SETTINGS" : "AJUSTES"}</span>
          <p className="v3-sc-serif-page">{isEn ? "Profile" : "Perfil"}</p>
        </div>

        <div className="v3-sc-prof-block">
          <span className="v3-sc-kicker">{isEn ? "ACCOUNT" : "CUENTA"}</span>
          <p className="v3-sc-prof-title">
            {isEn ? "Local mode" : "Modo local"}
          </p>
          <p className="v3-sc-prof-muted">
            {isEn
              ? "Your 4am Journal works offline right away."
              : "Tu Diario de las 4am funciona sin cuenta desde ahora."}
          </p>
          <span className="v3-sc-dark-pill is-inline">
            {isEn ? "Sign in with email" : "Entrar con correo"}
          </span>
        </div>

        <div className="v3-sc-prof-block">
          <span className="v3-sc-kicker">{isEn ? "LANGUAGE" : "IDIOMA"}</span>
          <div className="v3-sc-lang-row">
            <span className={`v3-sc-lang-pill ${!isEn ? "is-on" : ""}`}>
              Español
            </span>
            <span className={`v3-sc-lang-pill ${isEn ? "is-on" : ""}`}>
              English
            </span>
          </div>
        </div>

        <div className="v3-sc-prof-block is-last">
          <span className="v3-sc-kicker">
            {isEn ? "JOURNAL PRIVACY" : "PRIVACIDAD DEL DIARIO"}
          </span>
          <p className="v3-sc-prof-title is-sm">
            {isEn ? "3 entries on this phone" : "3 entradas en este teléfono"}
          </p>
          <p className="v3-sc-prof-muted">
            {isEn
              ? "Your text never leaves this device."
              : "El texto nunca sale de tu dispositivo."}
          </p>
        </div>
      </div>
      <MiniDock active="profile" isEn={isEn} />
    </>
  );
}

export function AppShowcaseV3({ locale = "es" }: { locale?: Locale }) {
  const isEn = locale === "en";
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState<ScreenIndex>(2);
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

  const ringX = `${(activeIndex - 2) * 8}px`;

  const handleSelect = (id: ScreenIndex) => {
    setActiveIndex(id);
  };

  return (
    <section
      id="v3app"
      ref={sectionRef}
      data-section="app"
      className={`v3-app ${revealed ? "is-revealed" : ""}`}
    >
      <div className="v3-app-head">
        <p className="v3-pill v3-app-kicker">
          {isEn
            ? "The 4am Journal · a Galene journal"
            : "Diario de las 4am · un diario de Galene"}
        </p>
        <h2 className="v3-h2 v3-app-title">
          {isEn ? "For when you wake up." : "Para cuando te despiertas."}
        </h2>
      </div>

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
                <div className="v3-app-card-screen" data-tone={screen.tone}>
                  {renderScreenContent(screen.tone, isEn)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Full-viewport 4K horizontal top-down Galene ring band with signature shine overposed on top of the 5 screens */}
        <div
          aria-hidden="true"
          className="v3-top-ring-overlay"
          style={
            {
              "--ring-x": ringX,
            } as CSSProperties
          }
        >
          <div className="v3-top-ring-float">
            <span className="v3-top-ring-glow" aria-hidden="true" />
            <Image
              src="/brand/galene-ring-top.webp"
              alt=""
              width={3840}
              height={640}
              unoptimized
              decoding="async"
              className="v3-top-ring-img"
            />
            <span className="v3-top-ring-shine" aria-hidden="true" />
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
