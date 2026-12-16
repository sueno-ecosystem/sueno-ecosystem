"use client";

import { useEffect, useRef, useState } from "react";

interface PlaybackResponse {
  url?: string;
  expiresAt?: string | null;
  access?: "free" | "members";
  error?: string;
}

export function VideoPlayer({
  videoId,
  posterUrl,
  captionsEnUrl,
  captionsEsUrl,
  title,
}: {
  videoId: string;
  posterUrl?: string | null;
  captionsEnUrl?: string | null;
  captionsEsUrl?: string | null;
  title: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [accessMode, setAccessMode] = useState<"free" | "members" | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "locked" | "unavailable" | "error">("loading");
  const [message, setMessage] = useState<string | null>(null);
  const retryCountRef = useRef(0);
  const resumeTimeRef = useRef(0);

  const [refreshTick, setRefreshTick] = useState(0);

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

  function handleMediaError() {
    // Free videos may 404 while media.galenesleep.com DNS is pending -> neutral unavailable state
    if (accessMode === "free") {
      setStatus("unavailable");
      setMessage("Video no disponible.");
      return;
    }
    // Auto-refresh signed URL once on 403 / expiry for members videos, preserving position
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

  if (status === "locked") {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-line bg-card p-6 text-center">
        {posterUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={posterUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm"
          />
        )}
        <div className="relative z-10 max-w-sm space-y-2">
          <p className="text-sm font-semibold text-foreground">{message}</p>
          <p className="text-xs text-muted">
            Inicia sesión con una membresía activa para desbloquear esta lección.
          </p>
        </div>
      </div>
    );
  }

  if (status === "unavailable" || status === "error") {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-line bg-card p-6 text-center">
        {posterUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={posterUrl}
            alt={title}
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <div className="relative z-10 space-y-2">
          <p className="text-sm font-medium text-muted">{message ?? "Video no disponible."}</p>
          <button
            type="button"
            onClick={() => {
              retryCountRef.current = 0;
              setStatus("loading");
              setMessage(null);
              setRefreshTick((t) => t + 1);
            }}
            className="rounded-full border border-line bg-background/80 px-4 py-1.5 text-xs font-medium text-foreground hover:border-accent"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-line bg-black">
      {src ? (
        <video
          ref={videoRef}
          src={src}
          poster={posterUrl ?? undefined}
          controls
          playsInline
          crossOrigin="anonymous"
          onLoadedMetadata={() => {
            if (resumeTimeRef.current > 0 && videoRef.current) {
              videoRef.current.currentTime = resumeTimeRef.current;
              resumeTimeRef.current = 0;
            }
          }}
          onError={handleMediaError}
          className="h-full w-full"
        >
          {captionsEnUrl && (
            <track kind="subtitles" src={captionsEnUrl} srcLang="en" label="English" />
          )}
          {captionsEsUrl && (
            <track kind="subtitles" src={captionsEsUrl} srcLang="es" label="Español" />
          )}
        </video>
      ) : (
        <div className="flex h-full w-full items-center justify-center text-xs text-muted">
          Cargando video…
        </div>
      )}
    </div>
  );
}
