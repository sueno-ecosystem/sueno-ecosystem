"use client";

import Link from "next/link";

export type ContentTabKey =
  | "posts"
  | "newsletter"
  | "testimonials"
  | "comments"
  | "pages"
  | "topics";

const TABS: { key: ContentTabKey; label: string; href: string }[] = [
  { key: "posts", label: "Publicaciones", href: "/posts" },
  { key: "newsletter", label: "Newsletter", href: "/newsletter" },
  { key: "testimonials", label: "Testimonios", href: "/testimonials" },
  { key: "comments", label: "Comentarios", href: "/comments" },
  { key: "pages", label: "Páginas del sitio", href: "/pages" },
  { key: "topics", label: "Temas", href: "/topics" },
];

export function ContentTabs({
  active,
  membershipEnabled = false,
}: {
  active: ContentTabKey;
  membershipEnabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <nav
        aria-label="Secciones de contenido"
        className="-mx-1 flex items-center gap-1 overflow-x-auto border-b border-border px-1 pb-2"
      >
        {TABS.map((t) => {
          const isActive = t.key === active;
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex min-h-[38px] shrink-0 items-center rounded-md px-3 text-xs font-medium transition ${
                isActive
                  ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
                  : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      {!membershipEnabled && (
        <p className="rounded-md border border-border bg-bg-subtle px-3 py-1.5 text-[11px] text-fg-muted">
          Membresía desactivada — todo el contenido es gratuito
        </p>
      )}
    </div>
  );
}
