"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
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

const seg = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const ease = (x: number) => x * x * (3 - 2 * x);

const ZERO_VARS: Record<string, string> = {
  "--t": "0",
  "--m": "0",
  "--r": "0",
  "--rl": "0",
  "--f": "0",
  "--n": "0",
};

const ONE_VARS: Record<string, string> = {
  "--t": "1",
  "--m": "1",
  "--r": "1",
  "--rl": "1",
  "--f": "1",
  "--n": "1",
};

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
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const prepRaf1Ref = useRef(0);
  const prepRaf2Ref = useRef(0);
  const decodeTimerRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const t0Ref = useRef(0);
  const pausedAtRef = useRef(0);
  const nightsAtRef = useRef(0);
  const visibleRef = useRef(true);
  const startedRef = useRef(false);
  const finishedRef = useRef(false);
  const lastVarsRef = useRef<Record<string, string>>({});
  const lastClassesRef = useRef<{ shown: boolean; live: boolean; done: boolean }>({
    shown: false,
    live: false,
    done: false,
  });

  const applyVars = useCallback(
    (
      el: HTMLElement,
      vars: Record<string, string>,
      shown: boolean,
      live: boolean,
      done: boolean
    ) => {
      const prevVars = lastVarsRef.current;
      for (const [k, v] of Object.entries(vars)) {
        if (prevVars[k] !== v) {
          el.style.setProperty(k, v);
          prevVars[k] = v;
        }
      }
      const prevCls = lastClassesRef.current;
      if (prevCls.shown !== shown) {
        el.classList.toggle("hb-shown", shown);
        prevCls.shown = shown;
      }
      if (prevCls.live !== live) {
        el.classList.toggle("hb-live", live);
        prevCls.live = live;
      }
      if (prevCls.done !== done) {
        el.classList.toggle("hb-done", done);
        prevCls.done = done;
      }
    },
    []
  );

  const stopRaf = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const cancelPrep = useCallback(() => {
    if (prepRaf1Ref.current) {
      cancelAnimationFrame(prepRaf1Ref.current);
      prepRaf1Ref.current = 0;
    }
    if (prepRaf2Ref.current) {
      cancelAnimationFrame(prepRaf2Ref.current);
      prepRaf2Ref.current = 0;
    }
    if (decodeTimerRef.current !== null) {
      clearTimeout(decodeTimerRef.current);
      decodeTimerRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    const el = pinRef.current;
    if (!el || finishedRef.current || !visibleRef.current || !startedRef.current) return;

    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (still) {
      applyVars(el, ONE_VARS, true, true, true);
      finishedRef.current = true;
      stopRaf();
      return;
    }

    const tick = (now: number) => {
      if (!visibleRef.current) {
        rafRef.current = 0;
        return;
      }

      if (!t0Ref.current) {
        t0Ref.current = now;
      }

      const p = Math.min(1, Math.max(0, (now - t0Ref.current) / 4200));
      const f = ease(seg(p, 0.74, 0.94));
      if (f >= 0.999 && !nightsAtRef.current) nightsAtRef.current = now;
      if (f < 0.5) nightsAtRef.current = 0;
      const n = nightsAtRef.current
        ? Math.min(1, Math.max(0, (now - nightsAtRef.current) / 1600))
        : 0;

      const done = p >= 1 && nightsAtRef.current > 0 && now - nightsAtRef.current >= 1650;
      if (done) {
        applyVars(el, ONE_VARS, true, true, true);
        finishedRef.current = true;
        rafRef.current = 0;
        return;
      }

      applyVars(
        el,
        {
          "--t": ease(seg(p, 0.02, 0.24)).toFixed(4),
          "--m": ease(seg(p, 0.24, 0.38)).toFixed(4),
          "--r": ease(seg(p, 0.28, 0.54)).toFixed(4),
          "--rl": ease(seg(p, 0.54, 0.76)).toFixed(4),
          "--f": f.toFixed(4),
          "--n": n.toFixed(4),
        },
        f > 0.01,
        f > 0.6,
        false
      );

      rafRef.current = requestAnimationFrame(tick);
    };

    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [applyVars, stopRaf]);

  const beginSequence = useCallback(async () => {
    const el = pinRef.current;
    if (!el) return;

    runIdRef.current += 1;
    const runId = runIdRef.current;

    cancelPrep();
    stopRaf();
    t0Ref.current = 0;
    pausedAtRef.current = 0;
    nightsAtRef.current = 0;
    startedRef.current = false;
    finishedRef.current = false;

    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (still) {
      applyVars(el, ONE_VARS, true, true, true);
      startedRef.current = true;
      finishedRef.current = true;
      return;
    }

    applyVars(el, ZERO_VARS, false, false, false);

    const img = el.querySelector<HTMLImageElement>(".hb-ring");
    if (img && typeof img.decode === "function") {
      await Promise.race([
        img.decode().catch(() => {}),
        new Promise<void>((resolve) => {
          decodeTimerRef.current = window.setTimeout(() => {
            decodeTimerRef.current = null;
            resolve();
          }, 150);
        }),
      ]);
      if (decodeTimerRef.current !== null) {
        clearTimeout(decodeTimerRef.current);
        decodeTimerRef.current = null;
      }
    }

    if (runId !== runIdRef.current) return;

    await new Promise<void>((resolve) => {
      prepRaf1Ref.current = requestAnimationFrame(() => {
        prepRaf1Ref.current = 0;
        prepRaf2Ref.current = requestAnimationFrame(() => {
          prepRaf2Ref.current = 0;
          resolve();
        });
      });
    });

    if (runId !== runIdRef.current) return;

    startedRef.current = true;
    if (visibleRef.current && !finishedRef.current) {
      startLoop();
    }
  }, [applyVars, cancelPrep, startLoop, stopRaf]);

  useEffect(() => {
    registerSuperProperties({ hook: hookId });
  }, [hookId]);

  useEffect(() => {
    const section = sectionRef.current;
    let io: IntersectionObserver | undefined;
    if (section && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          const nextVisible = entries.some((e) => e.isIntersecting);
          const wasVisible = visibleRef.current;
          visibleRef.current = nextVisible;
          if (!nextVisible && wasVisible) {
            if (
              !finishedRef.current &&
              startedRef.current &&
              t0Ref.current > 0 &&
              !pausedAtRef.current
            ) {
              pausedAtRef.current = performance.now();
            }
            stopRaf();
          } else if (nextVisible && !wasVisible && !finishedRef.current) {
            if (pausedAtRef.current > 0 && t0Ref.current > 0) {
              const delta = performance.now() - pausedAtRef.current;
              t0Ref.current += delta;
              if (nightsAtRef.current > 0) {
                nightsAtRef.current += delta;
              }
              pausedAtRef.current = 0;
            }
            if (startedRef.current) {
              startLoop();
            }
          }
        },
        { threshold: 0.01 }
      );
      io.observe(section);
    }

    void beginSequence();
    return () => {
      runIdRef.current += 1;
      io?.disconnect();
      cancelPrep();
      stopRaf();
    };
  }, [beginSequence, cancelPrep, startLoop, stopRaf]);

  const handleReplay = useCallback(() => {
    void beginSequence();
  }, [beginSequence]);

  return (
    <section id="v3top" ref={sectionRef} data-section="hero" className="hb-hs">
      <div ref={pinRef} className="hb-pin">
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

        <div className="hb-kicker">
          {isEn ? "Awake again at 4am." : "Otra vez despierta a las 4am."}
          <small>
            {isEn ? "A broken night. Another one." : "Una noche rota. Otra más."}
          </small>
        </div>

        <div className="hb-title">
          <h1>{isEn ? "Calm nights. Whole days." : hookText}</h1>
          <p>
            <span className="hb-m1">
              {isEn
                ? "Calm mends what the night breaks."
                : "La calma une lo que la noche rompe."}
            </span>
            <span className="hb-m2">
              {isEn
                ? "A long life is about 30,000 nights. Galene walks with you through every one."
                : "Una vida larga son unas 30.000 noches. Galene te acompaña en cada una."}
            </span>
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
