"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CART_EVENT, loadCart } from "@/lib/cart";
import { localizePath, type Locale } from "@/lib/i18n";

export function CartHeaderBadge({ locale = "es" }: { locale?: Locale }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => {
      const items = loadCart();
      setCount(items.reduce((sum, it) => sum + it.quantity, 0));
    };
    sync();
    window.addEventListener(CART_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CART_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <Link
      href={localizePath("/carrito", locale)}
      aria-label={locale === "en" ? "Open cart" : "Abrir carrito"}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#D8C5A0] bg-[#FBF8F3] text-[#1F2340] no-underline transition hover:border-[#B8893E]"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      {count > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#1F2340] px-1 text-[10px] font-semibold text-[#E9CD92]">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
