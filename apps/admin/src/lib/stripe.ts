import "server-only";

import { createHash } from "node:crypto";
import Stripe from "stripe";

/**
 * Validates that the admin Stripe key is a Restricted Key (`rk_...`) and refuses
 * full secret keys (`sk_...`) so the admin can never run with unrestricted Stripe access.
 * Never logs or prints any portion of the key value.
 */
export function assertAdminStripeKey(): void {
  const raw = process.env.STRIPE_SECRET_KEY?.trim();
  if (!raw) return;

  if (raw.startsWith("sk_")) {
    throw new Error(
      "Refusing to run admin with a full Stripe secret key (sk_*). Configure a Stripe Restricted Key (rk_*) in STRIPE_SECRET_KEY."
    );
  }

  if (!raw.startsWith("rk_")) {
    throw new Error(
      "Invalid admin STRIPE_SECRET_KEY format. Expected a Stripe Restricted Key starting with rk_."
    );
  }
}

export function isAdminStripeConfigured(): boolean {
  const raw = process.env.STRIPE_SECRET_KEY?.trim();
  return Boolean(raw && raw.startsWith("rk_"));
}

/**
 * Returns true if the configured admin key is a live restricted key (`rk_live_*`),
 * false for test keys (`rk_test_*`) or when unconfigured.
 */
export function getAdminStripeLivemode(): boolean {
  const raw = process.env.STRIPE_SECRET_KEY?.trim();
  return Boolean(raw && raw.startsWith("rk_live_"));
}

export function getAdminStripe(): Stripe {
  assertAdminStripeKey();
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("Stripe is not configured.");
  }
  return new Stripe(key);
}

/**
 * Deterministic idempotency key for Stripe write calls (max 255 chars per Stripe).
 */
export function stripeIdempotencyKey(scope: string, parts: readonly (string | number | boolean | null | undefined)[]): string {
  const hash = createHash("sha256")
    .update(`${scope}:${parts.map((p) => String(p ?? "")).join("|")}`)
    .digest("hex")
    .slice(0, 32);
  return `galene-admin-${scope}-${hash}`;
}
