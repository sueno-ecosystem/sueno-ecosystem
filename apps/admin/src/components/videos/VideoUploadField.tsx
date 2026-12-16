"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Upload, X } from "lucide-react";
import {
  MAX_VIDEO_BYTES,
  MULTIPART_PART_SIZE,
  inferMediaContentType,
  isAllowedVideoContentType,
} from "@/lib/media/storage";

interface CompletedPart {
  partNumber: number;
  etag: string;
}

interface ActiveSession {
  videoId: string;
  file: File;
  uploadId: string;
  key: string;
  partSize: number;
  totalParts: number;
  completedParts: Map<number, string>;
  durationSeconds: number | null;
}

const CONCURRENCY = 3;
const MAX_PART_RETRIES = 3;

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readLocalVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      const d = Number.isFinite(v.duration) ? Math.round(v.duration) : null;
      URL.revokeObjectURL(objectUrl);
      resolve(d && d > 0 ? d : null);
    };
    v.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    v.src = objectUrl;
  });
}

function uploadPartXhr(
  url: string,
  chunk: Blob,
  onProgress: (loaded: number) => void,
  signal: AbortSignal
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);

    const onAbort = () => {
      xhr.abort();
      reject(new DOMException("Upload canceled", "AbortError"));
    };
    if (signal.aborted) {
      reject(new DOMException("Upload canceled", "AbortError"));
      return;
    }
    signal.addEventListener("abort", onAbort, { once: true });

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) onProgress(evt.loaded);
    };
    xhr.onload = () => {
      signal.removeEventListener("abort", onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader("ETag") || xhr.getResponseHeader("etag");
        if (!etag) {
          reject(
            new Error(
              "R2 response missing ETag header. Ensure R2 bucket CORS includes ExposeHeaders: ['ETag']."
            )
          );
          return;
        }
        resolve(etag.replace(/^"+|"+$/g, ""));
      } else {
        reject(new Error(`Part upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => {
      signal.removeEventListener("abort", onAbort);
      reject(new Error("Network error uploading part."));
    };
    xhr.send(chunk);
  });
}

export function VideoUploadField({
  videoId,
  onEnsureVideoId,
  access,
  currentKey,
  disabled = false,
  onUploaded,
  onPosterCaptured,
}: {
  videoId: string | null;
  onEnsureVideoId?: () => Promise<string | null>;
  access: "free" | "members";
  currentKey: string | null;
  disabled?: boolean;
  onUploaded: (result: {
    key: string;
    durationSeconds: number | null;
    videoId: string;
  }) => Promise<void>;
  onPosterCaptured: (posterKey: string, videoId: string) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sessionRef = useRef<ActiveSession | null>(null);
  const resolvedVideoIdRef = useRef<string | null>(videoId);

  useEffect(() => {
    if (videoId) resolvedVideoIdRef.current = videoId;
  }, [videoId]);

  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<"idle" | "inspecting" | "uploading" | "paused_error" | "completing">("idle");
  const [error, setError] = useState<string | null>(null);
  const [bytesUploaded, setBytesUploaded] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [speedBps, setSpeedBps] = useState(0);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [capturingPoster, setCapturingPoster] = useState(false);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  async function runUploadLoop(session: ActiveSession) {
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase("uploading");
    setError(null);

    const { videoId: activeVideoId, file, uploadId, partSize, totalParts, completedParts } = session;
    const inFlightBytes = new Map<number, number>();
    const startTime = Date.now();
    const initialDoneBytes = Array.from(completedParts.keys()).reduce((sum, pn) => {
      const start = (pn - 1) * partSize;
      const end = Math.min(file.size, start + partSize);
      return sum + (end - start);
    }, 0);

    const updateProgress = () => {
      let done = 0;
      for (const pn of completedParts.keys()) {
        const start = (pn - 1) * partSize;
        done += Math.min(file.size, start + partSize) - start;
      }
      for (const loaded of inFlightBytes.values()) {
        done += loaded;
      }
      setBytesUploaded(Math.min(file.size, done));
      const elapsedSec = Math.max(0.2, (Date.now() - startTime) / 1000);
      setSpeedBps(Math.max(0, (done - initialDoneBytes) / elapsedSec));
    };

    const pendingParts: number[] = [];
    for (let pn = 1; pn <= totalParts; pn += 1) {
      if (!completedParts.has(pn)) pendingParts.push(pn);
    }

    let nextIdx = 0;
    const errorBox: { current: Error | null } = { current: null };

    async function worker() {
      while (!controller.signal.aborted && !errorBox.current) {
        const idx = nextIdx++;
        if (idx >= pendingParts.length) break;
        const partNumber = pendingParts[idx];
        const start = (partNumber - 1) * partSize;
        const end = Math.min(file.size, start + partSize);
        const chunk = file.slice(start, end);

        let attempt = 0;
        let uploaded = false;
        while (attempt < MAX_PART_RETRIES && !controller.signal.aborted) {
          attempt += 1;
          try {
            const signRes = await fetch("/api/media/multipart/part", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ videoId: activeVideoId, uploadId, partNumber }),
              signal: controller.signal,
            });
            const signData = (await signRes.json()) as { uploadUrl?: string; error?: string };
            if (!signRes.ok || !signData.uploadUrl) {
              throw new Error(signData.error ?? "Failed to sign upload part.");
            }

            const etag = await uploadPartXhr(
              signData.uploadUrl,
              chunk,
              (loaded) => {
                inFlightBytes.set(partNumber, loaded);
                updateProgress();
              },
              controller.signal
            );

            inFlightBytes.delete(partNumber);
            completedParts.set(partNumber, etag);
            updateProgress();
            uploaded = true;
            break;
          } catch (err) {
            inFlightBytes.delete(partNumber);
            if (err instanceof DOMException && err.name === "AbortError") {
              return;
            }
            if (attempt >= MAX_PART_RETRIES) {
              errorBox.current = err instanceof Error ? err : new Error("Upload failed.");
              controller.abort();
              return;
            }
            await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1)));
          }
        }
        if (!uploaded && !controller.signal.aborted) break;
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pendingParts.length) }, () => worker()));

    if (controller.signal.aborted && !errorBox.current) {
      // Explicit user cancel handled in handleCancel
      return;
    }

    if (errorBox.current) {
      setError(`${errorBox.current.message} (${completedParts.size}/${totalParts} parts saved — click Resume to continue)`);
      setPhase("paused_error");
      return;
    }

    setPhase("completing");
    try {
      const parts: CompletedPart[] = Array.from(completedParts.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([partNumber, etag]) => ({ partNumber, etag }));

      const completeRes = await fetch("/api/media/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: activeVideoId, uploadId, parts }),
      });
      const completeData = (await completeRes.json()) as { key?: string; error?: string };
      if (!completeRes.ok || !completeData.key) {
        throw new Error(completeData.error ?? "Failed to finalize upload.");
      }

      await onUploaded({
        key: completeData.key,
        durationSeconds: session.durationSeconds,
        videoId: activeVideoId,
      });

      sessionRef.current = null;
      setPhase("idle");
      setBytesUploaded(0);
      setTotalBytes(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to finalize upload.");
      setPhase("paused_error");
    }
  }

  async function handleFileSelected(file: File) {
    setError(null);

    if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
      setError("El video debe pesar entre 1 byte y 3.5 GB.");
      return;
    }

    const contentType = inferMediaContentType(file.name, file.type);
    if (!isAllowedVideoContentType(contentType)) {
      setError("Formato de video no soportado. Usa MP4, MOV, WebM, M4V o MKV.");
      return;
    }

    setPhase("inspecting");
    const durationSeconds = await readLocalVideoDuration(file);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(URL.createObjectURL(file));

    try {
      let activeVideoId = videoId || resolvedVideoIdRef.current;
      if (!activeVideoId && onEnsureVideoId) {
        activeVideoId = await onEnsureVideoId();
      }
      if (!activeVideoId) {
        throw new Error("No se pudo preparar la subida del video.");
      }
      resolvedVideoIdRef.current = activeVideoId;

      const startRes = await fetch("/api/media/multipart/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: activeVideoId,
          contentType,
          sizeBytes: file.size,
        }),
      });
      const startData = (await startRes.json()) as {
        uploadId?: string;
        key?: string;
        partSize?: number;
        totalParts?: number;
        error?: string;
      };
      if (!startRes.ok || !startData.uploadId || !startData.key) {
        throw new Error(startData.error ?? "Failed to initialize upload.");
      }

      const session: ActiveSession = {
        videoId: activeVideoId,
        file,
        uploadId: startData.uploadId,
        key: startData.key,
        partSize: startData.partSize ?? MULTIPART_PART_SIZE,
        totalParts: startData.totalParts ?? Math.ceil(file.size / MULTIPART_PART_SIZE),
        completedParts: new Map(),
        durationSeconds,
      };
      sessionRef.current = session;
      setTotalBytes(file.size);
      setBytesUploaded(0);
      await runUploadLoop(session);
    } catch (err) {
      setPhase("idle");
      setError(err instanceof Error ? err.message : "Failed to start upload.");
    }
  }

  async function handleCancel() {
    abortRef.current?.abort();
    const session = sessionRef.current;
    sessionRef.current = null;
    setPhase("idle");
    setBytesUploaded(0);
    setTotalBytes(0);
    setError(null);

    if (session) {
      await fetch("/api/media/multipart/abort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: session.videoId, uploadId: session.uploadId }),
      }).catch(() => {});
    }
  }

  async function captureLocalFrameAsPoster() {
    const el = localVideoRef.current;
    if (!el || disabled) return;
    const activeVideoId = videoId || resolvedVideoIdRef.current;
    if (!activeVideoId) return;
    setCapturingPoster(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = el.videoWidth || 1280;
      canvas.height = el.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported.");
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );
      if (!blob) throw new Error("Could not encode poster frame.");

      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "poster",
          entityId: activeVideoId,
          contentType: "image/jpeg",
          sizeBytes: blob.size,
        }),
      });
      const presignData = (await presignRes.json()) as {
        uploadUrl?: string;
        key?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignData.uploadUrl || !presignData.key) {
        throw new Error(presignData.error ?? "Failed to get poster upload URL.");
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/jpeg" },
        body: blob,
      });
      if (!putRes.ok) throw new Error(`Poster upload failed (${putRes.status})`);

      await onPosterCaptured(presignData.key, activeVideoId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to capture poster.");
    } finally {
      setCapturingPoster(false);
    }
  }

  const pct = totalBytes > 0 ? Math.min(100, Math.round((bytesUploaded / totalBytes) * 100)) : 0;
  const remainingBytes = Math.max(0, totalBytes - bytesUploaded);
  const etaSec = speedBps > 0 ? Math.ceil(remainingBytes / speedBps) : null;
  const busy = phase === "inspecting" || phase === "uploading" || phase === "completing";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-fg">
          Video (MP4 H.264 + AAC · Fast Start) —{" "}
          <span className="font-mono text-fg-muted">
            {access === "members" ? "galene-members (private)" : "galene-media (public)"}
          </span>
        </span>
        {currentKey && <span className="font-mono text-[11px] text-fg-muted">{currentKey}</span>}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled || busy) return;
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFileSelected(file);
        }}
        onClick={() => !disabled && !busy && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-6 text-center transition-colors ${
          dragging ? "border-accent bg-accent/5" : "border-border bg-bg hover:border-fg-muted/50"
        } ${disabled || busy ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mp4,.mov,.m4v,.webm,.mkv,.avi,.ogv"
          disabled={disabled || busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFileSelected(file);
            e.target.value = "";
          }}
          className="hidden"
        />
        <Upload className="h-4 w-4 text-fg-muted" />
        <p className="mt-1.5 text-xs text-fg">
          {phase === "inspecting"
            ? "Preparando video…"
            : phase === "uploading"
              ? `Subiendo… ${pct}%`
              : phase === "completing"
                ? "Finalizando subida…"
                : "Arrastra un video o haz clic para subir"}
        </p>
        <p className="mt-0.5 text-[11px] text-fg-muted">
          MP4, MOV (iPhone), WebM, M4V, MKV · máx. 3.5 GB
        </p>
      </div>

      {(phase === "uploading" || phase === "paused_error" || phase === "completing") && (
        <div className="space-y-2 rounded-md border border-border bg-bg p-3">
          <div className="h-1.5 w-full overflow-hidden rounded bg-bg-muted">
            <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-fg-muted">
            <span className="font-mono">
              {formatMb(bytesUploaded)} / {formatMb(totalBytes)} ({pct}%)
              {speedBps > 0 ? ` · ${(speedBps / (1024 * 1024)).toFixed(1)} MB/s` : ""}
              {etaSec !== null && phase === "uploading" ? ` · ~${etaSec}s left` : ""}
            </span>

            <div className="flex items-center gap-2">
              {phase === "paused_error" && (
                <button
                  type="button"
                  onClick={() => sessionRef.current && void runUploadLoop(sessionRef.current)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-accent px-3 py-1.5 text-xs font-medium text-fg hover:bg-accent/10 sm:min-h-0 sm:px-2 sm:py-0.5"
                >
                  <RefreshCw className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                  <span>Resume</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCancel()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs text-fg-muted hover:text-red-500 sm:min-h-0 sm:px-2 sm:py-0.5"
              >
                <X className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
          {error}
        </div>
      )}

      {localPreviewUrl && !disabled && (
        <div className="space-y-2 rounded-md border border-border bg-bg p-3">
          <p className="text-xs font-medium text-fg-muted">
            Pick poster frame from selected file (scrub to desired frame, then capture)
          </p>
          <video
            ref={localVideoRef}
            src={localPreviewUrl}
            controls
            playsInline
            className="max-h-56 w-full rounded border border-border bg-black"
          />
          <button
            type="button"
            disabled={capturingPoster}
            onClick={() => void captureLocalFrameAsPoster()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3.5 py-2 text-sm font-medium text-fg hover:bg-bg-muted disabled:opacity-60 sm:min-h-0 sm:w-auto sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            <span>{capturingPoster ? "Capturando…" : "Usar este cuadro"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
