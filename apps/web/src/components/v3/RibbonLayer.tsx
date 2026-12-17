"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface RibbonGeometry {
  w: number;
  h: number;
  heroBottom: number;
  band: string;
  top: string;
  bottom: string;
  arc: string;
  inn: string;
  arcTop: number;
  arcH: number;
  font: number;
}

const DEFAULT_RIBBON: RibbonGeometry = {
  w: 1440,
  h: 100,
  heroBottom: 0,
  band: "",
  top: "",
  bottom: "",
  arc: "",
  inn: "",
  arcTop: 0,
  arcH: 10,
  font: 56,
};

function fmt(n: number): string {
  return n.toFixed(1);
}

function buildLine(pts: readonly [number, number][]): string {
  return "M" + pts.map((q) => `${fmt(q[0])} ${fmt(q[1])}`).join("L");
}

export function RibbonLayer({
  children,
  arcText = "El miedo no te deja dormir. La calma, sí.",
}: {
  children: React.ReactNode;
  arcText?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const arcMidPathRef = useRef<SVGPathElement>(null);
  const arcTextRef = useRef<SVGTextPathElement>(null);
  const edgeGroupRef = useRef<SVGGElement>(null);
  const edgePathRef = useRef<SVGPathElement>(null);
  const edgeHeadRef = useRef<SVGGElement>(null);

  const [rib, setRib] = useState<RibbonGeometry>(DEFAULT_RIBBON);

  const arcOffRef = useRef(50);
  const arcRafRef = useRef(0);
  const arcVisibleRef = useRef(false);
  const arcT0Ref = useRef(0);
  const reducedMotionRef = useRef(false);

  const layoutRibbon = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;

    const W = root.offsetWidth;
    const Hh = root.offsetHeight;
    if (!W || !Hh) return;

    const rootRect = root.getBoundingClientRect();
    const heroEl = root.querySelector<HTMLElement>('[data-section="hero"]');
    const heroBottom = heroEl
      ? Math.max(0, Math.round(heroEl.getBoundingClientRect().bottom - rootRect.top))
      : 0;
    const secs = Array.from(root.querySelectorAll<HTMLElement>("[data-ribbon]"));

    const band: string[] = [];
    const top: string[] = [];
    const bot: string[] = [];
    let arcD = "";
    let arcIn = "";
    let arcTop = 0;
    let arcH = 10;

    const isMobile = W < 768;

    for (const sec of secs) {
      const secRect = sec.getBoundingClientRect();
      const y0 = secRect.top - rootRect.top;
      if (heroBottom > 0 && y0 < heroBottom - 80) continue;
      const h = sec.offsetHeight;
      const isArcSec = Boolean(sec.dataset.arcText);

      const cx = W / 2;
      const rx = W * 0.54;
      const base = isMobile && isArcSec ? y0 + h * 0.9 : y0 + h * 0.97;
      const ry =
        isMobile && isArcSec
          ? Math.min(h * 0.72, Math.max(rx * 0.82, 195))
          : Math.min(h * 0.7, rx * 0.62);

      const O: [number, number][] = [];
      const I: [number, number][] = [];

      for (let k = 0; k <= 72; k++) {
        const th = Math.PI - (Math.PI * k) / 72;
        const c = Math.cos(th);
        const sn = Math.sin(th);
        const x = cx + rx * c;
        const y = base - ry * sn;
        let nx = -c / rx;
        let ny = sn / ry;
        const m = Math.hypot(nx, ny) || 1;
        nx /= m;
        ny /= m;

        let w: number;
        if (!isMobile) {
          w = 34 + 46 * Math.pow(sn, 0.6);
        } else if (isArcSec) {
          w = 24 + 34 * Math.pow(sn, 0.6);
        } else {
          w = 22 + 30 * Math.pow(sn, 0.6);
        }

        O.push([x, y]);
        I.push([x + nx * w, y + ny * w]);
      }

      band.push(buildLine(O) + "L" + buildLine(I.slice().reverse()).slice(1) + "Z");
      top.push(buildLine(O));
      bot.push(buildLine(I));

      if (isArcSec) {
        arcTop = Math.max(heroBottom, Math.round(y0 - 40));
        arcH = Math.round(h + 80);
        const loc = (pts: readonly [number, number][]): [number, number][] =>
          pts.map((q) => [q[0], q[1] - arcTop]);
        const mid = O.map((q, k): [number, number] => [
          (q[0] + I[k][0]) / 2,
          (q[1] + I[k][1]) / 2,
        ]);
        arcD = buildLine(loc(mid));
        arcIn = buildLine(loc(I));
      }
    }

    const baseFont = isMobile
      ? Math.round(Math.max(20, Math.min(38, W * 0.056)))
      : Math.round(Math.max(28, Math.min(60, W * 0.04)));

    setRib({
      w: W,
      h: Hh,
      heroBottom,
      band: band.join(""),
      top: top.join(""),
      bottom: bot.join(""),
      arc: arcD,
      inn: arcIn,
      arcTop,
      arcH,
      font: baseFont,
    });
  }, []);

  // Measure actual rendered SVG textPath length vs arch path length (~85%, min 26px)
  useEffect(() => {
    const pathEl = arcMidPathRef.current;
    const tpEl = arcTextRef.current;
    if (!pathEl || !tpEl || !rib.arc) return;

    let cancelled = false;
    const fitText = () => {
      if (cancelled) return;
      let pathLen = 0;
      let textLen = 0;
      try {
        pathLen = pathEl.getTotalLength();
        textLen = tpEl.getComputedTextLength();
      } catch {
        return;
      }
      if (!pathLen || !textLen) return;

      const targetLen = Math.min(pathLen * 0.84, rib.w - 48);
      const minFont = rib.w < 480 ? 20 : 26;
      if (textLen > targetLen) {
        const fitted = Math.max(minFont, Math.floor(rib.font * (targetLen / textLen)));
        if (fitted < rib.font) {
          setRib((prev) => (prev.font === fitted ? prev : { ...prev, font: fitted }));
        }
      }
    };

    const raf = requestAnimationFrame(fitText);
    document.fonts?.ready.then(fitText).catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [arcText, rib.arc, rib.font, rib.w]);

  useEffect(() => {
    const raf = requestAnimationFrame(layoutRibbon);
    return () => cancelAnimationFrame(raf);
  }, [arcText, layoutRibbon]);

  // Layout observer
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const raf = requestAnimationFrame(layoutRibbon);
    document.fonts?.ready.then(layoutRibbon).catch(() => {});

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => layoutRibbon());
      ro.observe(root);
    }
    window.addEventListener("resize", layoutRibbon, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", layoutRibbon);
    };
  }, [layoutRibbon]);

  // Section 2 scroll-driven textPath + 11s edge glint rAF (active only while within +-200px of viewport)
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const arcSec = root.querySelector<HTMLElement>("[data-arc-text]");
    if (!arcSec) return;

    reducedMotionRef.current =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (reducedMotionRef.current) {
      arcTextRef.current?.setAttribute("startOffset", "50%");
      edgeGroupRef.current?.setAttribute("opacity", "0");
      return;
    }

    arcT0Ref.current = Date.now();

    const stopArcRaf = () => {
      if (arcRafRef.current) {
        cancelAnimationFrame(arcRafRef.current);
        arcRafRef.current = 0;
      }
    };

    const arcTick = () => {
      if (!arcVisibleRef.current) {
        arcRafRef.current = 0;
        return;
      }

      const vh = window.innerHeight || 800;
      const r = arcSec.getBoundingClientRect();
      const c = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      const u = 2 * c - 1;
      const target = 50 + 40 * Math.sign(u) * Math.pow(Math.abs(u), 1.8);
      arcOffRef.current += (target - arcOffRef.current) * 0.08;

      if (arcTextRef.current) {
        arcTextRef.current.setAttribute("startOffset", `${arcOffRef.current.toFixed(2)}%`);
      }

      const p0 = edgePathRef.current;
      const head = edgeHeadRef.current;
      const g = edgeGroupRef.current;
      if (p0 && head && g && typeof p0.getTotalLength === "function") {
        let L = 0;
        try {
          L = p0.getTotalLength();
        } catch {
          L = 0;
        }
        if (L > 0) {
          const now = Date.now();
          const raw = (((now - arcT0Ref.current) / 11000) % 1 + 1) % 1;
          const h = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
          const pt = p0.getPointAtLength(h * L);
          head.setAttribute("transform", `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
          const alpha = 0.7 * Math.min(1, raw / 0.15, (1 - raw) / 0.15);
          g.setAttribute("opacity", alpha.toFixed(3));
        }
      }

      arcRafRef.current = requestAnimationFrame(arcTick);
    };

    const startArcRaf = () => {
      if (!arcRafRef.current && arcVisibleRef.current) {
        arcRafRef.current = requestAnimationFrame(arcTick);
      }
    };

    let io: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        (entries) => {
          arcVisibleRef.current = entries.some((e) => e.isIntersecting);
          if (arcVisibleRef.current) {
            startArcRaf();
          } else {
            stopArcRaf();
          }
        },
        { rootMargin: "80px 0px", threshold: 0 }
      );
      io.observe(arcSec);
    } else {
      arcVisibleRef.current = true;
      startArcRaf();
    }

    return () => {
      io?.disconnect();
      stopArcRaf();
    };
  }, []);

  return (
    <div ref={rootRef} className="rroot">
      {/* Full-page static translucent Luna ribbon arches */}
      {rib.band ? (
        <svg
          aria-hidden="true"
          className="v3-ribbon-svg"
          viewBox={`0 0 ${rib.w} ${rib.h}`}
          width={rib.w}
          height={rib.h}
          style={
            rib.heroBottom > 0
              ? { clipPath: `inset(${rib.heroBottom}px 0 0 0)` }
              : undefined
          }
        >
          <defs>
            <linearGradient id="ribFill" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#B8893E" stopOpacity="0.06" />
              <stop offset="0.45" stopColor="#B8893E" stopOpacity="0.24" />
              <stop offset="0.7" stopColor="#B8893E" stopOpacity="0.14" />
              <stop offset="1" stopColor="#B8893E" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="ribEdge" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#B8893E" stopOpacity="0.15" />
              <stop offset="0.5" stopColor="#B8893E" stopOpacity="0.55" />
              <stop offset="1" stopColor="#B8893E" stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <path d={rib.band} fill="url(#ribFill)" />
          <path d={rib.top} fill="none" stroke="url(#ribEdge)" strokeWidth="1.4" />
          <path
            d={rib.bottom}
            fill="none"
            stroke="url(#ribEdge)"
            strokeOpacity="0.5"
            strokeWidth="1"
          />
        </svg>
      ) : null}

      {/* Section 2 dedicated small SVG layer for textPath + inner-edge glint */}
      {rib.arc && rib.arcTop > 0 ? (
        <svg
          aria-hidden="true"
          className="v3-arc-layer"
          viewBox={`0 0 ${rib.w} ${rib.arcH}`}
          width={rib.w}
          height={rib.arcH}
          style={{ top: `${rib.arcTop}px` }}
        >
          <defs>
            <radialGradient id="edgeHeadG">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="0.22" stopColor="#f6e3b4" />
              <stop offset="0.5" stopColor="#d4a95c" stopOpacity="0.65" />
              <stop offset="1" stopColor="#B8893E" stopOpacity="0" />
            </radialGradient>
          </defs>
          <path ref={arcMidPathRef} id="arcTextPath" d={rib.arc} fill="none" />
          <g ref={edgeGroupRef} fill="none" data-edge="in" opacity="0">
            <path ref={edgePathRef} pathLength={1} d={rib.inn} stroke="none" />
            <g ref={edgeHeadRef} data-head="1">
              <circle r="9" fill="url(#edgeHeadG)" opacity="0.55" />
              <circle r="1.4" fill="#fffaf0" opacity="0.9" />
            </g>
          </g>
          <text
            fill="#1F2340"
            style={{
              fontFamily: 'var(--font-cormorant), "Cormorant Garamond", serif',
              fontWeight: 500,
              fontSize: `${rib.font}px`,
              letterSpacing: "0.005em",
            }}
          >
            <textPath
              ref={arcTextRef}
              href="#arcTextPath"
              startOffset="50%"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {arcText}
            </textPath>
          </text>
        </svg>
      ) : null}

      {children}
    </div>
  );
}
