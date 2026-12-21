"use client";

import { useEffect, useRef, useState } from "react";

const WAVE_BARS = [
  22, 38, 28, 52, 74, 46, 34, 66, 88, 54, 38, 70, 94, 60, 42, 78,
  50, 30, 62, 84, 56, 36, 68, 92, 58, 40, 72, 48, 32, 60, 82, 52,
  36, 64, 86, 54, 38, 70, 46, 30, 58, 76, 48, 34, 54, 32,
];

const SPEEDS = [1, 1.25, 1.5] as const;
const SLEEP_OPTIONS = [15, 30, 0] as const;

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PodcastPlayer({
  audioUrl,
  durationSeconds,
  seekRequest,
  onTimeUpdateMs,
}: {
  audioUrl?: string | null;
  durationSeconds?: number | null;
  seekRequest?: { ms: number; seq: number } | null;
  onTimeUpdateMs?: (ms: number) => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const waveContainerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef(0);

  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSeconds ?? 24 * 60);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [sleepIdx, setSleepIdx] = useState(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(15 * 60);

  useEffect(() => {
    if (!seekRequest) return;
    const targetSec = seekRequest.ms / 1000;
    if (audioRef.current) {
      audioRef.current.currentTime = targetSec;
    }
    const id = requestAnimationFrame(() => setCurrentSec(targetSec));
    return () => cancelAnimationFrame(id);
  }, [seekRequest]);

  // Smooth audio-reactive waveform animation while playing
  useEffect(() => {
    if (!playing) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      phaseRef.current += dt * 6.5;

      // Fallback clock if no direct audio file URL is attached
      if (!audioUrl) {
        setCurrentSec((prev) => {
          const next = prev + dt * SPEEDS[speedIdx];
          const clamped = next >= totalSec ? 0 : next;
          onTimeUpdateMs?.(clamped * 1000);
          return clamped;
        });
      }

      const container = waveContainerRef.current;
      if (container) {
        const filledCount = Math.round(WAVE_BARS.length * (totalSec > 0 ? currentSec / totalSec : 0));
        const nodes = container.querySelectorAll<HTMLElement>("[data-wave-bar]");
        nodes.forEach((el, i) => {
          const base = WAVE_BARS[i] ?? 40;
          const wave =
            Math.sin(phaseRef.current + i * 0.45) * 0.34 +
            Math.cos(phaseRef.current * 0.65 - i * 0.25) * 0.2;
          const boost = i >= filledCount - 3 && i <= filledCount + 2 ? 1.22 : 1;
          const px = Math.max(4, Math.min(44, Math.round(base * 0.42 * (1 + wave) * boost)));
          el.style.height = `${px}px`;
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [playing, audioUrl, speedIdx, totalSec, currentSec, onTimeUpdateMs]);

  // Sleep timer countdown
  useEffect(() => {
    if (!playing || sleepRemainingSec === null) return;
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioRef.current?.pause();
          setPlaying(false);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [playing, sleepRemainingSec]);

  function togglePlay() {
    if (audioUrl && audioRef.current) {
      if (audioRef.current.paused) {
        void audioRef.current.play();
      } else {
        audioRef.current.pause();
      }
    } else {
      setPlaying((p) => !p);
    }
  }

  function stepBy(deltaSec: number) {
    const next = Math.max(0, Math.min(totalSec, currentSec + deltaSec));
    if (audioRef.current) audioRef.current.currentTime = next;
    setCurrentSec(next);
    onTimeUpdateMs?.(next * 1000);
  }

  function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[nextIdx];
  }

  function cycleSleep() {
    const nextIdx = (sleepIdx + 1) % SLEEP_OPTIONS.length;
    setSleepIdx(nextIdx);
    const mins = SLEEP_OPTIONS[nextIdx];
    setSleepRemainingSec(mins > 0 ? mins * 60 : null);
  }

  const ratio = totalSec > 0 ? Math.min(1, Math.max(0, currentSec / totalSec)) : 0;
  const filledCount = Math.round(WAVE_BARS.length * ratio);
  const sleepLabel = SLEEP_OPTIONS[sleepIdx] > 0 ? `${SLEEP_OPTIONS[sleepIdx]}m` : "Off";

  return (
    <div className="rounded-[26px] bg-[radial-gradient(ellipse_at_50%_0%,#2E365E,#1F2340_68%)] p-6 text-[#F6F1E9] shadow-[0_24px_54px_rgba(31,35,64,0.22)]">
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setTotalSec(e.currentTarget.duration);
            }
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setCurrentSec(t);
            onTimeUpdateMs?.(t * 1000);
          }}
        />
      )}

      {/* 46 Thin Audio-Reactive Waveform Bars */}
      <div className="space-y-2">
        <div ref={waveContainerRef} className="flex h-12 items-center justify-between gap-[2px]">
          {WAVE_BARS.map((h, i) => (
            <button
              key={i}
              type="button"
              data-wave-bar={i}
              aria-label={`Ir al ${Math.round(((i + 1) / WAVE_BARS.length) * 100)}%`}
              onClick={() => {
                const target = ((i + 1) / WAVE_BARS.length) * totalSec;
                if (audioRef.current) audioRef.current.currentTime = target;
                setCurrentSec(target);
                onTimeUpdateMs?.(target * 1000);
              }}
              className="w-[2.5px] shrink-0 rounded-full transition-[height,background-color] duration-100"
              style={{
                height: `${Math.max(5, Math.round(h * 0.42))}px`,
                backgroundColor: i < filledCount ? "#E9CD92" : "rgba(246, 241, 233, 0.24)",
              }}
            />
          ))}
        </div>

        <div className="flex justify-between text-[11px] tabular-nums text-[#C9CFD6]">
          <span>{formatClock(currentSec)}</span>
          <span>{formatClock(totalSec)}</span>
        </div>
      </div>

      {/* Controls: Speed · -15s · Play/Pause · +15s · Sleep Timer */}
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={cycleSpeed}
          className="w-12 rounded-full border border-[#F6F1E9]/20 py-1.5 text-xs font-medium text-[#C9CFD6]"
        >
          {SPEEDS[speedIdx]}×
        </button>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => stepBy(-15)}
            className="px-2 py-1 text-xs font-medium text-[#C9CFD6] hover:text-[#F6F1E9]"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pausar episodio" : "Reproducir episodio"}
            className="flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-[#E9CD92] bg-[#B8893E]/25 text-lg text-[#F6F1E9] shadow-lg transition-transform hover:scale-105"
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            onClick={() => stepBy(15)}
            className="px-2 py-1 text-xs font-medium text-[#C9CFD6] hover:text-[#F6F1E9]"
          >
            +15s
          </button>
        </div>

        <button
          type="button"
          onClick={cycleSleep}
          title="Temporizador para dormir"
          className="w-12 rounded-full border border-[#F6F1E9]/20 py-1.5 text-xs font-medium text-[#E9CD92]"
        >
          {sleepLabel}
        </button>
      </div>
    </div>
  );
}
