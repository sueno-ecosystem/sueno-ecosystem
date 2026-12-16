"use client";

import { useEffect } from "react";

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onCancel();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:px-4"
      onClick={() => !loading && onCancel()}
    >
      <div
        className="safe-bottom w-full rounded-t-2xl border border-border bg-bg p-5 shadow-xl md:max-w-sm md:rounded-lg md:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-dialog-title" className="text-base font-semibold text-fg md:text-sm">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">{description}</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[44px] rounded-md border border-border bg-bg px-4 py-2 text-sm font-medium text-fg hover:bg-bg-muted md:min-h-0 md:px-3 md:py-1.5 md:text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] rounded-md px-4 py-2 text-sm font-medium text-white disabled:opacity-60 md:min-h-0 md:px-3 md:py-1.5 md:text-xs ${
              destructive ? "bg-red-600 hover:bg-red-700" : "bg-accent hover:opacity-90"
            }`}
          >
            {loading ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
