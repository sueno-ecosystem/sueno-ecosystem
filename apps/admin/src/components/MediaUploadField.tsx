"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import {
  inferMediaContentType,
  type MediaKind,
  type MediaVisibility,
  type PresignResponse,
} from "@/lib/media/storage";

export function MediaUploadField({
  kind,
  entityId,
  visibility,
  accept,
  label,
  hint,
  currentKey,
  disabled = false,
  onUploaded,
}: {
  kind: MediaKind;
  entityId: string;
  visibility?: MediaVisibility;
  accept: string;
  label: string;
  hint: string;
  currentKey: string | null;
  disabled?: boolean;
  onUploaded: (res: PresignResponse, file: File) => void | Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function uploadFile(file: File) {
    setError(null);
    setProgress(0);

    try {
      const contentType = inferMediaContentType(file.name, file.type);
      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          entityId,
          contentType,
          sizeBytes: file.size,
          ...(visibility ? { visibility } : {}),
        }),
      });

      const presignData = (await presignRes.json()) as Partial<PresignResponse> & { error?: string };
      if (!presignRes.ok || !presignData.uploadUrl || !presignData.key) {
        throw new Error(presignData.error ?? "No se pudo obtener el enlace de subida.");
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", presignData.uploadUrl!);
        xhr.setRequestHeader("Content-Type", contentType);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Error al subir a R2 (${xhr.status}).`));
        };
        xhr.onerror = () =>
          reject(
            new Error(
              "Error de red al subir a R2 (revisa la política CORS del bucket en Cloudflare R2)."
            )
          );
        xhr.send(file);
      });

      await onUploaded(presignData as PresignResponse, file);
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setError(err instanceof Error ? err.message : "No se pudo subir el archivo.");
    }
  }

  const effectiveAccept = accept.includes("image/") ? "image/*" : accept;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-fg">{label}</span>
        {currentKey && (
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            Archivo cargado
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (disabled) return;
          const file = e.dataTransfer.files?.[0];
          if (file) void uploadFile(file);
        }}
        onClick={() => !disabled && inputRef.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-5 text-center transition-colors ${
          dragging ? "border-accent bg-accent/5" : "border-border bg-bg hover:border-fg-muted/50"
        } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={effectiveAccept}
          disabled={disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadFile(file);
            e.target.value = "";
          }}
          className="hidden"
        />
        <Upload className="h-4 w-4 text-fg-muted" />
        <p className="mt-1.5 text-xs text-fg">
          {progress !== null ? `Subiendo… ${progress}%` : "Arrastra un archivo o haz clic para subir"}
        </p>
        <p className="mt-0.5 text-[11px] text-fg-muted">{hint}</p>
      </div>

      {progress !== null && (
        <div className="h-1 w-full overflow-hidden rounded bg-bg-muted">
          <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && <p className="text-xs text-amber-600 dark:text-amber-400">{error}</p>}
    </div>
  );
}
