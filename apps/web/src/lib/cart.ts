"use client";

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantTitle: string | null;
  kicker: string;
  imageUrl: string | null;
  amount: number; // integer cents
  currency: "usd" | "cop";
  quantity: number;
}

const STORAGE_KEY = "galene_cart_v1";
export const CART_EVENT = "galene:cart-change";

function emitChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_EVENT));
  }
}

export function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is CartItem =>
        Boolean(x && typeof x === "object" && typeof x.variantId === "string" && typeof x.quantity === "number" && x.quantity > 0)
    );
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    emitChange();
  } catch {
    // Ignore storage quota errors
  }
}

export function addToCart(nextItem: CartItem): CartItem[] {
  const current = loadCart();
  const idx = current.findIndex((it) => it.variantId === nextItem.variantId);
  const updated =
    idx >= 0
      ? current.map((it, i) =>
          i === idx
            ? { ...it, quantity: Math.min(20, it.quantity + nextItem.quantity) }
            : it
        )
      : [...current, { ...nextItem, quantity: Math.max(1, Math.min(20, nextItem.quantity)) }];
  saveCart(updated);
  return updated;
}

export function updateCartItemQty(variantId: string, delta: number): CartItem[] {
  const current = loadCart();
  const updated = current
    .map((it) =>
      it.variantId === variantId
        ? { ...it, quantity: Math.min(20, it.quantity + delta) }
        : it
    )
    .filter((it) => it.quantity > 0);
  saveCart(updated);
  return updated;
}

export function removeFromCart(variantId: string): CartItem[] {
  const updated = loadCart().filter((it) => it.variantId !== variantId);
  saveCart(updated);
  return updated;
}

export function formatCartPrice(amountCents: number, currency: string): string {
  const cur = currency.toLowerCase();
  const major = amountCents / 100;
  if (cur === "cop") {
    if (major >= 1000) return `${Math.round(major / 1000)}K`;
    return `$${Math.round(major).toLocaleString("es-CO")} COP`;
  }
  return `$${major.toLocaleString("en-US", {
    minimumFractionDigits: major % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} USD`;
}
