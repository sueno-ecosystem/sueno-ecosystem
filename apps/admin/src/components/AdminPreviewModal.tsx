"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Monitor, Smartphone, X } from "lucide-react";

export function AdminPreviewModal({
  open,
  title,
  liveUrl,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  liveUrl?: string | null;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [viewport, setViewport] = useState<"mobile" | "desktop">("desktop");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista previa: ${title}`}
      onClick={onClose}
    >
      {/* Top toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg px-4 py-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">
            Vista previa
          </span>
          <p className="truncate text-xs font-medium text-fg">{title}</p>
        </div>

        <div className="flex items-center gap-2">
          {/* Viewport toggle */}
          <div className="hidden items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs transition ${
                viewport === "mobile"
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Móvil</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs transition ${
                viewport === "desktop"
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Escritorio</span>
            </button>
          </div>

          {liveUrl && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs text-fg-muted hover:text-fg sm:inline-flex"
            >
              <span>Abrir en el sitio</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vista previa"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-border text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Preview canvas */}
      <div
        className="flex flex-1 justify-center overflow-y-auto p-3 sm:p-6"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`@container h-fit min-h-[420px] w-full overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] shadow-2xl transition-all ${
            viewport === "mobile" ? "max-w-[390px]" : "max-w-[920px]"
          }`}
        >
          {/* Mini Galene header bar */}
          <div className="flex items-center justify-between border-b border-[#E6E0D6] bg-[#FBF8F3] px-5 py-3.5">
            <span className="text-[11px] font-semibold tracking-[0.26em] text-[#1F2340]">
              GALENE
            </span>
            <span className="text-[11px] text-[#5A6B7E]">
              {viewport === "mobile" ? "Vista móvil" : "Vista escritorio"}
            </span>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
