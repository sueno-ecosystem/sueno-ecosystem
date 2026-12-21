"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { TranscriptCue } from "@/lib/transcript";

interface PlaybackResponse {
  url?: string;
  expiresAt?: string | null;
  access?: "free" | "members";
  error?: string;
}

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "00:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function VideoPlayer({
  videoId,
  posterUrl,
  captionsEnUrl,
  captionsEsUrl,
  title,
  cues = [],
  seekRequest,
  onTimeUpdateMs,
}: {
  videoId: string;
  posterUrl?: string | null;
  captionsEnUrl?: string | null;
  captionsEsUrl?: string | null;
  title: string;
  cues?: TranscriptCue[];
  seekRequest?: { ms: number; seq: number } | null;
  onTimeUpdateMs?: (ms: number) => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [accessMode, setAccessMode] = useState<"free" | "members" | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "locked" | "unavailable" | "error">("loading");
  const [message, setMessage] = useState<string | null>(null);
  const retryCountRef = useRef(0);
  const resumeTimeRef = useRef(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [captionLang, setCaptionLang] = useState<"es" | "en">("es");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const hasEnglishTrack = Boolean(captionsEnUrl) || cues.some((c) => Boolean(c.text_en));

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/playback`, {
          cache: "no-store",
        });
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          setStatus("locked");
          setMessage("Este video es exclusivo para miembros de Galene.");
          return;
        }
        const data = (await res.json()) as PlaybackResponse;
        if (!active) return;
        if (!res.ok || !data.url) {
          setStatus("unavailable");
          setMessage("Video no disponible.");
          return;
        }
        setAccessMode(data.access ?? null);
        setSrc(data.url);
        setStatus("ready");
      } catch {
        if (!active) return;
        setStatus("unavailable");
        setMessage("Video no disponible.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [videoId, refreshTick]);

  useEffect(() => {
    if (!seekRequest || !videoRef.current) return;
    const nextSec = seekRequest.ms / 1000;
    videoRef.current.currentTime = nextSec;
    const id = requestAnimationFrame(() => setCurrentSec(nextSec));
    return () => cancelAnimationFrame(id);
  }, [seekRequest]);

  function handleMediaError() {
    if (accessMode === "free") {
      setStatus("unavailable");
      setMessage("Video no disponible.");
      return;
    }
    if (retryCountRef.current < 1) {
      retryCountRef.current += 1;
      resumeTimeRef.current = videoRef.current?.currentTime ?? 0;
      setStatus("loading");
      setRefreshTick((t) => t + 1);
      return;
    }
    setStatus("unavailable");
    setMessage("Video no disponible.");
  }

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
    } else {
      v.pause();
    }
  }

  function jumpBy(deltaSec: number) {
    const v = videoRef.current;
    if (!v) return;
    const next = Math.max(0, Math.min(v.duration || 0, v.currentTime + deltaSec));
    v.currentTime = next;
    setCurrentSec(next);
    onTimeUpdateMs?.(next * 1000);
  }

  function cycleSpeed() {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (videoRef.current) {
      videoRef.current.playbackRate = SPEEDS[nextIdx];
    }
  }

  function seekFromBar(e: React.MouseEvent<HTMLDivElement>) {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const next = ratio * v.duration;
    v.currentTime = next;
    setCurrentSec(next);
    onTimeUpdateMs?.(next * 1000);
  }

  function toggleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  }

  const currentMs = currentSec * 1000;
  const activeCue =
    cues.find((c) => currentMs >= c.startMs && currentMs <= c.endMs) ?? null;
  const activeCaptionText = activeCue
    ? captionLang === "en" && activeCue.text_en
      ? activeCue.text_en
      : activeCue.text
    : null;
  const progressPct = durationSec > 0 ? Math.min(100, Math.max(0, (currentSec / durationSec) * 100)) : 0;

  if (status === "locked") {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-[24px] border border-[#E6E0D6] bg-[#1F2340] p-6 text-center text-[#F6F1E9]">
        {posterUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={posterUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm"
          />
        )}
        <div className="relative z-10 max-w-sm space-y-2">
          <p className="text-sm font-semibold">{message}</p>
          <p className="text-xs text-[#C9CFD6]">
            Inicia sesión con una membresía activa para desbloquear esta lección.
          </p>
        </div>
      </div>
    );
  }

  if (status === "unavailable" || status === "error") {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[24px] border border-[#E6E0D6] bg-[#141729] p-6 text-center text-[#F6F1E9]">
        {posterUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={posterUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <p className="relative z-10 text-sm text-[#C9CFD6]">{message}</p>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className="relative w-full overflow-hidden rounded-[24px] bg-[#141729] text-[#F6F1E9] shadow-[0_24px_56px_rgba(31,35,64,0.22)]"
    >
      <div className="relative aspect-video w-full bg-[#141729]">
        {status === "loading" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center text-xs tracking-wide text-[#C9CFD6]">
            Cargando video…
          </div>
        )}

        {src && (
          <video
            ref={videoRef}
            src={src}
            poster={posterUrl ?? undefined}
            playsInline
            preload="metadata"
            onClick={togglePlay}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (Number.isFinite(v.duration)) setDurationSec(v.duration);
              if (resumeTimeRef.current > 0) {
                v.currentTime = resumeTimeRef.current;
                resumeTimeRef.current = 0;
              }
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setCurrentSec(t);
              onTimeUpdateMs?.(t * 1000);
            }}
            onError={handleMediaError}
            className="h-full w-full cursor-pointer object-contain"
          >
            {captionsEsUrl && (
              <track
                kind="subtitles"
                srcLang="es"
                label="Español"
                src={captionsEsUrl}
                default={captionLang === "es"}
              />
            )}
            {captionsEnUrl && (
              <track
                kind="subtitles"
                srcLang="en"
                label="English"
                src={captionsEnUrl}
                default={captionLang === "en"}
              />
            )}
          </video>
        )}

        {/* Center Play/Pause + ±10s Overlay */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-7">
          <button
            type="button"
            onClick={() => jumpBy(-10)}
            className="pointer-events-auto px-2 py-1 text-xs font-medium text-[#C9CFD6] transition-opacity hover:text-[#F6F1E9]"
          >
            -10s
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pausar" : "Reproducir"}
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E9CD92]/80 bg-[#141729]/70 text-lg text-[#F6F1E9] backdrop-blur-md transition-transform hover:scale-105"
          >
            {playing ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            onClick={() => jumpBy(10)}
            className="pointer-events-auto px-2 py-1 text-xs font-medium text-[#C9CFD6] transition-opacity hover:text-[#F6F1E9]"
          >
            +10s
          </button>
        </div>

        {/* Dedicated Lower-Third Caption Safe Zone */}
        {captionsOn && activeCaptionText && (
          <div className="pointer-events-none absolute inset-x-4 bottom-[86px] flex justify-center">
            <div className="max-w-[90%] rounded-xl border border-[#F6F1E9]/12 bg-[#101324]/85 px-3.5 py-1.5 text-center backdrop-blur-md">
              <p className="m-0 text-xs font-medium leading-snug text-[#F6F1E9] sm:text-sm">
                {activeCaptionText}
              </p>
            </div>
          </div>
        )}

        {/* Netflix-Style In-Player Audio & Subtitles Popover */}
        {settingsOpen && (
          <div className="absolute bottom-[74px] right-4 z-20 w-60 space-y-3 rounded-2xl border border-[#E9CD92]/30 bg-[#0F1222]/95 p-3.5 shadow-2xl backdrop-blur-lg">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#E9CD92]">
                Audio y Subtítulos
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-xs text-[#C9CFD6] hover:text-[#F6F1E9]"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[11px]">
              <div className="space-y-1.5">
                <span className="block text-[9.5px] uppercase tracking-[0.14em] text-[#8E99AD]">
                  Audio
                </span>
                <div className="rounded-lg border border-[#E9CD92]/45 bg-[#E9CD92]/15 px-2.5 py-1.5 text-[#F6F1E9]">
                  Español
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="block text-[9.5px] uppercase tracking-[0.14em] text-[#8E99AD]">
                  Subtítulos
                </span>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCaptionLang("es");
                      setCaptionsOn(true);
                    }}
                    className={`w-full rounded-lg px-2.5 py-1 text-left ${
                      captionsOn && captionLang === "es"
                        ? "border border-[#E9CD92]/45 bg-[#E9CD92]/15 text-[#F6F1E9]"
                        : "bg-[#F6F1E9]/6 text-[#C9CFD6]"
                    }`}
                  >
                    Español
                  </button>
                  <button
                    type="button"
                    disabled={!hasEnglishTrack}
                    onClick={() => {
                      if (!hasEnglishTrack) return;
                      setCaptionLang("en");
                      setCaptionsOn(true);
                    }}
                    className={`w-full rounded-lg px-2.5 py-1 text-left ${
                      captionsOn && captionLang === "en"
                        ? "border border-[#E9CD92]/45 bg-[#E9CD92]/15 text-[#F6F1E9]"
                        : "bg-[#F6F1E9]/6 text-[#C9CFD6] disabled:opacity-45"
                    }`}
                  >
                    {hasEnglishTrack ? "English · IA" : "EN · Próximamente"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Netflix-Style Icon-Only Bottom Controls + Galene Ring Scrub Bar (zero boxes behind icons) */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101323]/95 via-[#101323]/65 to-transparent px-4 pb-3 pt-6">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#C9CFD6]">
            <button
              type="button"
              onClick={cycleSpeed}
              title="Velocidad"
              className="inline-flex items-center gap-1 bg-transparent py-1 text-[#F6F1E9]"
            >
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m12 14 4-4" />
                <path d="M3.34 19a10 10 0 1 1 17.32 0" />
              </svg>
              <span>{SPEEDS[speedIdx]}×</span>
            </button>

            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => setSettingsOpen((v) => !v)}
                aria-label="Audio y Subtítulos"
                title="Audio y Subtítulos"
                className={`inline-flex items-center justify-center bg-transparent p-1 ${
                  settingsOpen ? "text-[#E9CD92]" : "text-[#F6F1E9]"
                }`}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M7 13h4" />
                  <path d="M13 13h4" />
                  <path d="M7 9h2" />
                  <path d="M11 9h6" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setCaptionsOn((v) => !v)}
                aria-label="CC"
                title="Subtítulos"
                className={`inline-flex items-center justify-center bg-transparent p-1 text-[10.5px] font-semibold ${
                  captionsOn ? "text-[#E9CD92]" : "text-[#8E99AD]"
                }`}
              >
                CC
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Pantalla completa"
                title="Pantalla completa"
                className="inline-flex items-center justify-center bg-transparent p-1 text-[#F6F1E9]"
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                  <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                </svg>
              </button>
            </div>
          </div>

          <div
            role="slider"
            aria-label="Progreso del video"
            aria-valuemin={0}
            aria-valuemax={Math.round(durationSec)}
            aria-valuenow={Math.round(currentSec)}
            tabIndex={0}
            onClick={seekFromBar}
            className="relative mt-1 flex h-5 cursor-pointer items-center"
          >
            <div className="relative h-[3.5px] w-full overflow-hidden rounded-full bg-[#F6F1E9]/20">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#B8893E] to-[#E9CD92]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {/* Galene Ring Thumb Indicator */}
            <span
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-[6px] flex items-end justify-center"
              style={{ left: `${progressPct}%` }}
            >
              <Image
                src="/brand/galene-ring.webp"
                alt=""
                width={52}
                height={28}
                unoptimized
                decoding="async"
                className="h-auto w-[26px] drop-shadow-[0_-2px_6px_rgba(233,205,146,0.75)]"
              />
            </span>
          </div>

          <div className="flex items-center justify-between text-[10px] tabular-nums text-[#C9CFD6]">
            <span>{formatClock(currentSec)}</span>
            <span>{durationSec > 0 ? formatClock(durationSec) : "--:--"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
