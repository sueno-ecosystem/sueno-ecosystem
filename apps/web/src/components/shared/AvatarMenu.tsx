"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { localizePath, type Locale } from "@/lib/i18n";

export function AvatarMenu({
  firstName,
  avatarUrl,
  isAccountActive,
  locale = "es",
}: {
  firstName: string | null;
  avatarUrl: string | null;
  isAccountActive: boolean;
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initial = (firstName?.trim()[0] || "G").toUpperCase();

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/signout", { method: "POST" });
    } finally {
      setOpen(false);
      router.push(localizePath("/", locale));
      router.refresh();
    }
  }

  return (
    <div ref={containerRef} className="ma-avwrap">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`ma-avlink cursor-pointer border-0 bg-transparent p-0 ${
          isAccountActive || open ? "on" : ""
        }`}
        aria-label="Menú de cuenta"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="ma-av overflow-hidden" aria-hidden="true">
          {avatarUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatarUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            initial
          )}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Opciones de cuenta"
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-56 rounded-2xl border border-[#E6E0D6] bg-white p-1.5 shadow-[0_14px_36px_rgba(31,35,64,0.14)]"
        >
          {firstName && (
            <div className="border-b border-[#EFE9DE] px-3 py-2">
              <p className="truncate text-sm font-medium text-[#1F2340]">
                {firstName}
              </p>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#5A6B7E]">
                {isEn ? "My account" : "Mi cuenta"}
              </p>
            </div>
          )}

          <div className="py-1">
            <Link
              href={localizePath("/account", locale)}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-[#1F2340] no-underline transition hover:bg-[#F6F1E9]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="text-[#5A6B7E]"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span>{isEn ? "Settings" : "Configuración"}</span>
            </Link>

            <Link
              href={localizePath("/account/pedidos", locale)}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-[#1F2340] no-underline transition hover:bg-[#F6F1E9]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="text-[#5A6B7E]"
              >
                <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                <path d="M3 6h18" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <span>{isEn ? "My orders" : "Mis pedidos"}</span>
            </Link>
          </div>

          <div className="border-t border-[#EFE9DE] pt-1">
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm text-[#8A3A2A] transition hover:bg-[#FDF4F2] disabled:opacity-60"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>
                {signingOut
                  ? isEn
                    ? "Signing out…"
                    : "Cerrando sesión…"
                  : isEn
                    ? "Sign out"
                    : "Cerrar sesión"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
