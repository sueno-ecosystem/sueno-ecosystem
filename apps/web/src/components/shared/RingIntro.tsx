"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

type RingPhase = "idle" | "playing" | "done";

/**
 * Landing hero intro (left line → light crosses ring → right line → flames),
 * decode-gated on GPU keyframes with the ring always layered cleanly on top of the horizon lines.
 */
export function RingIntro({
  maxWidth = 420,
  quote,
  caption,
  priority = false,
  className = "",
}: {
  maxWidth?: number;
  quote?: string;
  caption?: string;
  priority?: boolean;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);
  const raf1Ref = useRef(0);
  const raf2Ref = useRef(0);
  const decodeTimerRef = useRef<number | null>(null);
  const doneTimerRef = useRef<number | null>(null);
  const [phase, setPhase] = useState<RingPhase>("idle");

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
    if (doneTimerRef.current !== null) {
      clearTimeout(doneTimerRef.current);
      doneTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    runIdRef.current += 1;
    const runId = runIdRef.current;

    const startTimer = window.setTimeout(() => {
      void (async () => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
          setPhase("done");
          return;
        }

        const img = wrapRef.current?.querySelector<HTMLImageElement>("img");
        const imgReady =
          img && typeof img.decode === "function"
            ? img.decode().catch(() => {})
            : Promise.resolve();

        await Promise.race([
          imgReady,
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
        doneTimerRef.current = window.setTimeout(() => {
          doneTimerRef.current = null;
          if (runId === runIdRef.current) {
            setPhase("done");
          }
        }, 3550);
      })();
    }, 0);

    return () => {
      clearTimeout(startTimer);
      runIdRef.current += 1;
      clearTimers();
    };
  }, [clearTimers]);

  const phaseClasses = [
    phase === "playing" || phase === "done" ? "jx-play" : "",
    phase === "done" ? "jx-done" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={wrapRef}
      className={`w-full ${phaseClasses} ${className}`.trim()}
      style={{ maxWidth }}
    >
      <div aria-hidden="true" className="jx">
        <div className="jx-ln jx-l" />
        <div className="jx-ln jx-r" />
        <div className="jx-head-track jx-hl-track">
          <div className="jx-head jx-hl" />
        </div>
        <div className="jx-head-track jx-hr-track">
          <div className="jx-head jx-hr" />
        </div>
        <div className="jx-flame jx-flame-l" />
        <div className="jx-flame jx-flame-r" />
        <div className="jx-ring-clip">
          <Image
            src="/brand/galene-ring.webp"
            alt=""
            width={1670}
            height={975}
            priority={priority}
            unoptimized
            decoding="async"
            className="jx-ringimg"
          />
        </div>
      </div>

      {quote ? (
        <p className="ma-serif jx-fade mt-10 text-center text-[clamp(24px,3vw,34px)] italic text-[#F6F1E9]">
          {quote}
        </p>
      ) : null}
      {caption ? (
        <p className="ma-cap jx-fade mt-3 text-center font-sans text-[11px] not-italic tracking-[0.22em] text-[#C9CFD6]/80">
          {caption}
        </p>
      ) : null}
    </div>
  );
}
