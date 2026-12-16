"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

export function AdvancedSection({
  title = "Opciones avanzadas",
  description = "Configuración opcional (enlace, SEO, versión en inglés y ajustes técnicos).",
  defaultOpen = false,
  children,
}: {
  title?: string;
  description?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="rounded-lg border border-border bg-bg">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-bg-subtle"
      >
        <div>
          <p className="text-xs font-semibold text-fg">{title}</p>
          <p className="text-[11px] text-fg-muted">{description}</p>
        </div>
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-fg-muted" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" />
        )}
      </button>
      {open && (
        <div className="space-y-4 border-t border-border p-4">{children}</div>
      )}
    </section>
  );
}
