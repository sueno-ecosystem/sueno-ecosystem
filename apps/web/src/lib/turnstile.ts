import { createHash } from "node:crypto";

export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA";
const TOKEN_TTL_MS = 10 * 60_000;

const seenTokens = new Map<string, number>();
const inFlightTokens = new Set<string>();

function pruneSeenTokens(now: number): void {
  if (seenTokens.size <= 500) return;
  for (const [hash, expiresAt] of seenTokens) {
    if (expiresAt <= now) {
      seenTokens.delete(hash);
    }
  }
}

function isAllowedPreviewHostname(host: string, usingTestKey: boolean): boolean {
  if (usingTestKey) {
    return host === "example.com";
  }
  if (
    host === "galenerituals.com" ||
    host === "www.galenerituals.com" ||
    host === "localhost" ||
    host === "127.0.0.1"
  ) {
    return true;
  }
  return (
    host.endsWith(".vercel.app") &&
    (host.startsWith("galene") ||
      host.startsWith("sueno-ecosystem") ||
      host.startsWith("ecosystem"))
  );
}

export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp?: string | null
): Promise<boolean> {
  const isProduction = process.env.VERCEL_ENV === "production";
  const configuredSecret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (isProduction) {
    if (!configuredSecret || configuredSecret === TURNSTILE_TEST_SECRET_KEY) {
      return false;
    }
  }

  const secret = configuredSecret || TURNSTILE_TEST_SECRET_KEY;
  const usingTestKey = secret === TURNSTILE_TEST_SECRET_KEY;

  if (typeof token !== "string" || token.length < 1 || token.length > 2048) {
    return false;
  }

  const now = Date.now();
  pruneSeenTokens(now);
  const tokenHash = createHash("sha256").update(token).digest("hex");

  if ((seenTokens.get(tokenHash) ?? 0) > now || inFlightTokens.has(tokenHash)) {
    return false;
  }

  inFlightTokens.add(tokenHash);
  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!res.ok) return false;
    const data = (await res.json()) as {
      success?: boolean;
      hostname?: string;
      metadata?: { result_with_testing_key?: boolean };
    };

    if (data.success !== true) return false;

    const host = (data.hostname ?? "").toLowerCase();
    if (isProduction) {
      if (data.metadata?.result_with_testing_key) return false;
      if (host !== "galenerituals.com" && host !== "www.galenerituals.com") {
        return false;
      }
    } else if (!isAllowedPreviewHostname(host, usingTestKey)) {
      return false;
    }

    seenTokens.set(tokenHash, Date.now() + TOKEN_TTL_MS);
    return true;
  } catch {
    return false;
  } finally {
    inFlightTokens.delete(tokenHash);
  }
}
