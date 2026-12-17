"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocaleToggle } from "@/components/shared/LocaleToggle";
import { registerSuperProperties } from "@/lib/analytics";
import { localizePath, type Locale } from "@/lib/i18n";

const NIGHT_LINES = [
  { top: "82.995%", height: "0.86px", i: 0, o: 0.135 },
  { top: "83.341%", height: "0.91px", i: 1, o: 0.155 },
  { top: "83.838%", height: "0.97px", i: 2, o: 0.176 },
  { top: "84.466%", height: "1.03px", i: 3, o: 0.200 },
  { top: "85.216%", height: "1.08px", i: 4, o: 0.224 },
  { top: "86.079%", height: "1.14px", i: 5, o: 0.249 },
  { top: "87.050%", height: "1.19px", i: 6, o: 0.276 },
  { top: "88.122%", height: "1.25px", i: 7, o: 0.303 },
  { top: "89.293%", height: "1.31px", i: 8, o: 0.331 },
  { top: "90.559%", height: "1.36px", i: 9, o: 0.359 },
  { top: "91.916%", height: "1.42px", i: 10, o: 0.388 },
  { top: "93.363%", height: "1.48px", i: 11, o: 0.417 },
  { top: "94.897%", height: "1.53px", i: 12, o: 0.447 },
  { top: "96.515%", height: "1.59px", i: 13, o: 0.478 },
  { top: "98.217%", height: "1.64px", i: 14, o: 0.509 },
  { top: "100.000%", height: "1.70px", i: 15, o: 0.540 },
] as const;

type HeroPhase = "idle" | "playing" | "live" | "done";

export function HeroV3({
  hookId,
  hookText,
  locale = "es",
}: {
  hookId: string;
  hookText: string;
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const pinRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);
  const raf1Ref = useRef(0);
  const raf2Ref = useRef(0);
  const decodeTimerRef = useRef<number | null>(null);
  const liveTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const [phase, setPhase] = useState<HeroPhase>("idle");

  const clearTimers = useCallback(() => {
    if (raf1Ref.current) {
      cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = 0;
    }
    if (raf2Ref.current) {
      cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = 0;
    }
    if (decodeTimerRef.current !== null) {
      clearTimeout(decodeTimerRef.current);
      decodeTimerRef.current = null;
    }
    if (liveTimerRef.current !== null) {
      clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (doneTimerRef.current !== null) {
      clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }
  }, []);

  const beginSequence = useCallback(
    async (waitForAssets: boolean) => {
      runIdRef.current += 1;
      const runId = runIdRef.current;
      clearTimers();

      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setPhase("done");
        return;
      }

      setPhase("idle");

      if (waitForAssets) {
        const img = pinRef.current?.querySelector<HTMLImageElement>(".hb-ring");
        const imgReady =
          img && typeof img.decode === "function"
            ? img.decode().catch(() => {})
            : Promise.resolve();
        const fontsReady =
          document.fonts?.ready?.catch(() => {}) ?? Promise.resolve();

        await Promise.race([
          Promise.all([imgReady, fontsReady]),
          new Promise<void>((resolve) => {
            decodeTimerRef.current = window.setTimeout(() => {
              decodeTimerRef.current = null;
              resolve();
            }, 180);
          }),
        ]);
        if (decodeTimerRef.current !== null) {
          clearTimeout(decodeTimerRef.current);
          decodeTimerRef.current = null;
        }
      }

      if (runId !== runIdRef.current) return;

      await new Promise<void>((resolve) => {
        raf1Ref.current = requestAnimationFrame(() => {
          raf1Ref.current = 0;
          raf2Ref.current = requestAnimationFrame(() => {
            raf2Ref.current = 0;
            resolve();
          });
        });
      });

      if (runId !== runIdRef.current) return;

      setPhase("playing");
      liveTimerRef.current = window.setTimeout(() => {
        liveTimerRef.current = null;
        if (runId === runIdRef.current) {
          setPhase("live");
        }
      }, 3020);
      doneTimerRef.current = window.setTimeout(() => {
        doneTimerRef.current = null;
        if (runId === runIdRef.current) {
          setPhase("done");
        }
      }, 3550);
    },
    [clearTimers]
  );

  useEffect(() => {
    registerSuperProperties({ hook: hookId });
  }, [hookId]);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      void beginSequence(true);
    }, 0);
    return () => {
      clearTimeout(startTimer);
      runIdRef.current += 1;
      clearTimers();
    };
  }, [beginSequence, clearTimers]);

  const handleReplay = useCallback(() => {
    void beginSequence(false);
  }, [beginSequence]);

  const pinClassName = [
    "hb-pin",
    phase === "playing" || phase === "live" || phase === "done" ? "hb-play" : "",
    phase === "live" || phase === "done" ? "hb-live" : "",
    phase === "done" ? "hb-done" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section id="v3top" data-section="hero" className="hb-hs">
      <div ref={pinRef} className={pinClassName}>
        <div className="hb-art" aria-hidden="true">
          <div className="hb-box">
            <div className="hb-halo" />
            <div className="hb-ring-clip">
              <Image
                src="/brand/galene-ring.webp"
                alt=""
                width={1670}
                height={975}
                priority
                unoptimized
                decoding="async"
                fetchPriority="high"
                className="hb-ring"
              />
            </div>
            <div className="hb-headRing-track">
              <div className="hb-headRing" />
            </div>
            <div className="hb-ln hb-lnL" />
            <div className="hb-ln hb-lnR" />
            <div className="hb-headR-track">
              <div className="hb-headR" />
            </div>
            <div className="hb-pool" style={{ left: "36.7492%" }} />
            <div className="hb-pool" style={{ left: "63.2508%" }} />
            <div className="hb-joint" style={{ left: "36.7492%" }}>
              <i />
            </div>
            <div className="hb-joint hb-jR" style={{ left: "63.2508%" }}>
              <i />
            </div>
            <div className="hb-sea" />
            <div className="hb-spark-track">
              <div className="hb-spark" />
            </div>
            <div className="hb-plain">
              {NIGHT_LINES.map((line) => (
                <div
                  key={line.i}
                  className="hb-night"
                  style={
                    {
                      top: line.top,
                      height: line.height,
                      "--i": line.i,
                      "--o": line.o,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>
        </div>

        <header className="hb-top">
          <span className="hb-brand">GALENE</span>
          <nav
            aria-label={isEn ? "Primary navigation" : "Navegación principal"}
            className="hb-nav"
          >
            <Link href={localizePath("/tienda", locale)} className="hb-lang-inline">
              {isEn ? "Store" : "Tienda"}
            </Link>
            <LocaleToggle locale={locale} variant="night" />
            <Link
              className="btn-night"
              href={localizePath("/join", locale)}
              style={{ padding: "10px 20px" }}
            >
              {isEn ? "Sign in" : "Entrar"}
            </Link>
          </nav>
        </header>

        <div className="hb-title">
          <h1>{isEn ? "Calm nights. Whole days." : hookText}</h1>
          <p className="hb-sub">
            {isEn
              ? "A long life is about 30,000 nights. Galene walks with you through every one."
              : "Una vida larga son unas 30.000 noches. Galene te acompaña en cada una."}
          </p>
          <a className="hb-cta btn-night" href="#v3offer">
            {isEn ? "Start free" : "Empieza gratis"}
          </a>
        </div>

        <button type="button" onClick={handleReplay} className="hb-replay">
          {isEn ? "Replay ↺" : "Ver de nuevo ↺"}
        </button>
      </div>
    </section>
  );
}
