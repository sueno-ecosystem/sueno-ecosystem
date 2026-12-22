"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n";

type ScreenIndex = 0 | 1 | 2 | 3 | 4;
type ScreenTone = "profile" | "journal" | "home" | "community" | "store";

interface ScreenMeta {
  id: ScreenIndex;
  tone: ScreenTone;
  labelEs: string;
  labelEn: string;
}

const SCREENS: readonly ScreenMeta[] = [
  {
    id: 0,
    tone: "profile",
    labelEs: "Ajustes y privacidad",
    labelEn: "Settings and privacy",
  },
  {
    id: 1,
    tone: "journal",
    labelEs: "Diario de las 4am",
    labelEn: "The 4am Journal",
  },
  {
    id: 2,
    tone: "home",
    labelEs: "Tu espacio en Galene",
    labelEn: "Your space in Galene",
  },
  {
    id: 3,
    tone: "community",
    labelEs: "Comunidad y podcast",
    labelEn: "Community and podcast",
  },
  {
    id: 4,
    tone: "store",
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

function MiniTopBar({ dark = false, rightLabel }: { dark?: boolean; rightLabel?: string }) {
  return (
    <div
      className="v3-sc-topbar"
      aria-hidden="true"
      style={
        dark
          ? { background: "#1F2340", borderBottomColor: "transparent" }
          : { borderBottomColor: "transparent" }
      }
    >
      <span
        className="v3-sc-wordmark"
        style={dark ? { color: "#F6F1E9" } : undefined}
      >
        GALENE
      </span>
      <div className="v3-sc-topbar-right">
        {rightLabel ? (
          <span
            style={{
              background: "#1F2340",
              color: "#F6F1E9",
              fontSize: "7.5px",
              fontWeight: 500,
              padding: "3px 8px",
              borderRadius: "999px",
            }}
          >
            {rightLabel}
          </span>
        ) : (
          <span
            className="v3-sc-avatar"
            style={
              dark
                ? { background: "#F6F1E9", color: "#1F2340" }
                : undefined
            }
          >
            S
          </span>
        )}
      </div>
    </div>
  );
}

function MiniDock({ active, isEn }: { active: ScreenTone; isEn: boolean }) {
  const leftItems: { key: ScreenTone; label: string }[] = [
    { key: "home", label: isEn ? "Home" : "Inicio" },
    { key: "community", label: isEn ? "Community" : "Comunidad" },
  ];
  const rightItems: { key: ScreenTone; label: string }[] = [
    { key: "store", label: isEn ? "Store" : "Tienda" },
    { key: "profile", label: isEn ? "Profile" : "Perfil" },
  ];

  return (
    <div className="v3-sc-pill-wrap" aria-hidden="true">
      <div className="v3-sc-pill-dock">
        {leftItems.map((item) => (
          <span
            key={item.key}
            className={`v3-sc-pill-tab ${active === item.key ? "is-on" : ""}`}
          >
            <DockIcon tone={item.key} />
            <span className="v3-sc-pill-label">{item.label}</span>
          </span>
        ))}
        <span
          style={{
            width: "22px",
            height: "22px",
            borderRadius: "999px",
            background: active === "journal" ? "#B8893E" : "#1F2340",
            color: "#F6F1E9",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "13px",
            lineHeight: 1,
            flexShrink: 0,
            boxShadow: "0 2px 6px rgba(31,35,64,0.28)",
          }}
        >
          +
        </span>
        {rightItems.map((item) => (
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

function MiniSecondaryRing() {
  return (
    <div
      aria-hidden="true"
      style={{
        margin: "6px -12px 10px",
        height: "22px",
        overflow: "hidden",
      }}
    >
      <Image
        src="/brand/galene-ring-top.webp"
        alt=""
        width={480}
        height={80}
        unoptimized
        decoding="async"
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: 0.92,
        }}
      />
    </div>
  );
}

function renderScreenContent(tone: ScreenTone, isEn: boolean): ReactNode {
  if (tone === "home") {
    return (
      <>
        <MiniTopBar />
        <div className="v3-sc-scroll">
          <div className="v3-sc-greet" style={{ textAlign: "center" }}>
            <span className="v3-sc-kicker">
              {isEn ? "YOUR SPACE IN GALENE" : "TU ESPACIO EN GALENE"}
            </span>
            <p className="v3-sc-serif-page">
              {isEn ? "Good evening, Sofía." : "Buenas noches, Sofía."}
            </p>
            <p
              className="v3-sc-lead"
              style={{ margin: "3px auto 0", maxWidth: "175px" }}
            >
              {isEn
                ? "A quiet place to understand your nights without rush."
                : "Un lugar tranquilo para entender tus noches sin afán."}
            </p>
          </div>

          <MiniSecondaryRing />

          {/* Latest published podcast/video */}
          <div className="v3-sc-pod-night" style={{ marginTop: "8px" }}>
            <span className="v3-sc-kicker is-gold">
              {isEn ? "LATEST PODCAST" : "LO ÚLTIMO · PODCAST"}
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

          {/* Mixed This Week + Journal history */}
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
          <div className="v3-sc-paper-card" style={{ marginTop: "6px" }}>
            <span className="v3-sc-kicker" style={{ color: "#B8893E" }}>
              {isEn ? "4AM JOURNAL · THU 4:12 AM" : "DIARIO 4AM · JUE 4:12 AM"}
            </span>
            <p className="v3-sc-card-title" style={{ fontSize: "10.5px" }}>
              {isEn
                ? "Writing it down slowed my mind."
                : "Escribirlo aquí me bajó el ritmo."}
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
        <MiniTopBar />
        <div className="v3-sc-scroll">
          <div style={{ textAlign: "center", paddingTop: "2px" }}>
            <span className="v3-sc-kicker" style={{ color: "#B8893E" }}>
              {isEn ? "PRIVATE · ON THIS PHONE" : "PRIVADO · EN ESTE TELÉFONO"}
            </span>
            <p className="v3-sc-serif-page">
              {isEn ? "4am Journal" : "Diario de las 4am"}
            </p>
          </div>

          <MiniSecondaryRing />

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
        <MiniTopBar />
        <div className="v3-sc-scroll">
          <div className="v3-sc-head-block" style={{ textAlign: "center" }}>
            <span className="v3-sc-kicker" style={{ color: "#B8893E" }}>
              {isEn ? "AUDIO & VIDEO" : "AUDIO Y VIDEO"}
            </span>
            <p className="v3-sc-serif-page">
              {isEn ? "Community" : "Comunidad"}
            </p>
            <p className="v3-sc-lead" style={{ margin: "3px auto 0" }}>
              {isEn
                ? "Podcast episodes, short videos, and calm essays."
                : "Episodios del podcast, videos breves y escritos en calma."}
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
              {isEn ? "PODCAST · EP. 12" : "PODCAST · EP. 12"}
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
        <MiniTopBar dark />
        <div className="v3-sc-scroll" style={{ paddingTop: 0 }}>
          {/* Midnight Hero: Title ABOVE Main Galene Half-Ring + Gold Subtitle */}
          <div
            style={{
              margin: "0 -12px",
              padding: "4px 12px 10px",
              background: "#1F2340",
              textAlign: "center",
              overflow: "hidden",
            }}
          >
            <span className="v3-sc-kicker is-gold">
              {isEn ? "ATELIER & CURATED" : "ATELIER Y SELECCIÓN"}
            </span>
            <p className="v3-sc-serif-page" style={{ color: "#F6F1E9", marginTop: "1px" }}>
              {isEn ? "Store" : "Tienda"}
            </p>

            <div
              style={{
                position: "relative",
                width: "110px",
                height: "54px",
                margin: "3px auto 2px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  bottom: "12.3%",
                  right: "84.4%",
                  width: "120px",
                  height: "1px",
                  background: "rgba(233,205,146,0.6)",
                }}
              />
              <Image
                src="/brand/galene-ring.webp"
                alt=""
                width={120}
                height={60}
                unoptimized
                decoding="async"
                style={{ width: "110px", height: "54px", objectFit: "contain", position: "relative", zIndex: 2 }}
              />
              <span
                style={{
                  position: "absolute",
                  bottom: "12.3%",
                  left: "84.2%",
                  width: "120px",
                  height: "1px",
                  background: "rgba(233,205,146,0.6)",
                }}
              />
            </div>

            <p style={{ fontSize: "8.5px", lineHeight: 1.35, color: "#E9CD92", margin: "2px auto 0", maxWidth: "165px" }}>
              {isEn
                ? "Made in Colombia and curated objects for the night."
                : "Hecho en Colombia y objetos elegidos para tu noche."}
            </p>
          </div>

          {/* Smooth Midnight -> Marfil Fade */}
          <div
            aria-hidden="true"
            style={{
              margin: "0 -12px 8px",
              height: "16px",
              background: "linear-gradient(180deg, #1F2340 0%, rgba(31,35,64,0.28) 55%, #F6F1E9 100%)",
            }}
          />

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
      <MiniTopBar rightLabel={isEn ? "Log out" : "Salir"} />
      <div className="v3-sc-scroll">
        <div style={{ textAlign: "center", paddingTop: "2px" }}>
          <span
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "999px",
              background: "#1F2340",
              color: "#E9CD92",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "var(--font-serif), Georgia, serif",
              fontSize: "13px",
              marginBottom: "4px",
            }}
          >
            S
          </span>
          <span className="v3-sc-kicker" style={{ display: "block" }}>
            {isEn ? "SETTINGS" : "AJUSTES"}
          </span>
          <p className="v3-sc-serif-page">{isEn ? "Profile" : "Perfil"}</p>
        </div>

        <MiniSecondaryRing />

        {/* Midnight Noche CUENTA Focal Card */}
        <div
          style={{
            background: "#1F2340",
            color: "#F6F1E9",
            borderRadius: "14px",
            padding: "10px 12px",
            marginBottom: "8px",
          }}
        >
          <span className="v3-sc-kicker is-gold">{isEn ? "ACCOUNT" : "CUENTA"}</span>
          <p style={{ fontFamily: "var(--font-serif), Georgia, serif", fontSize: "14px", margin: "2px 0 0", color: "#F6F1E9" }}>
            sofia@galene.co
          </p>
          <p style={{ fontSize: "8.5px", color: "#C9CFD6", margin: "2px 0 0" }}>
            {isEn ? "Signed in to Galene" : "Sesión iniciada en Galene"}
          </p>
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
    </section>
  );
}
