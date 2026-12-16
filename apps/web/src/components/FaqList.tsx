"use client";

import { useRef } from "react";
import { track } from "@/lib/analytics";

export function FaqList({
  items,
  variant = "legacy",
}: {
  items: { q: string; a: string }[];
  variant?: "legacy" | "v3";
}) {
  const seen = useRef(new Set<string>());

  const handleToggle = (question: string, open: boolean) => {
    if (open && !seen.current.has(question)) {
      seen.current.add(question);
      track("faq_open", { question });
    }
  };

  if (variant === "v3") {
    return (
      <div className="v3-faq-list">
        {items.map((f) => (
          <details
            key={f.q}
            className="v3-faq-item"
            onToggle={(e) => handleToggle(f.q, (e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary className="v3-faq-summary">
              <span>{f.q}</span>
              <span className="v3-faq-plus" aria-hidden="true">
                +
              </span>
            </summary>
            <p className="v3-faq-answer">{f.a}</p>
          </details>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-10 divide-y divide-line rounded-3xl border border-line bg-card">
      {items.map((f) => (
        <details
          key={f.q}
          className="group px-6 py-5"
          onToggle={(e) => handleToggle(f.q, (e.currentTarget as HTMLDetailsElement).open)}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
            {f.q}
            <span className="text-muted transition group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
