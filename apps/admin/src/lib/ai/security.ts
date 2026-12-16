import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getAdminUrl, getSiteUrl } from "@/lib/site";

export const AI_QUOTA_DEFAULTS = {
  perMinute: 10,
  dailyPerUser: 100,
  dailyGlobal: 300,
} as const;

export class AiSecurityError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly headers?: Record<string, string>
  ) {
    super(message);
    this.name = "AiSecurityError";
  }
}

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin.toLowerCase();
  } catch {
    return null;
  }
}

function getAllowedAdminOrigins(req: Request): Set<string> {
  const allowed = new Set<string>();

  const configuredAdmin = normalizeOrigin(getAdminUrl());
  if (configuredAdmin) allowed.add(configuredAdmin);

  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").trim();
  const forwardedProto = (req.headers.get("x-forwarded-proto") ?? "").split(",")[0]?.trim();
  if (host) {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const proto = forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : isLocal
        ? "http"
        : "https";
    const reqOrigin = normalizeOrigin(`${proto}://${host}`);
    if (reqOrigin) allowed.add(reqOrigin);
  }

  if (process.env.VERCEL_URL) {
    const vercelOrigin = normalizeOrigin(`https://${process.env.VERCEL_URL}`);
    if (vercelOrigin) allowed.add(vercelOrigin);
  }
  if (process.env.VERCEL_BRANCH_URL) {
    const branchOrigin = normalizeOrigin(`https://${process.env.VERCEL_BRANCH_URL}`);
    if (branchOrigin) allowed.add(branchOrigin);
  }

  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000");
    allowed.add("http://localhost:3001");
    allowed.add("http://127.0.0.1:3000");
    allowed.add("http://127.0.0.1:3001");
  }

  return allowed;
}

/**
 * Enforces CSRF Origin/Sec-Fetch-Site verification, strict JSON Content-Type,
 * and Content-Length ceilings on every `/api/ai/*` POST request.
 */
export function assertAiPostRequest(req: Request, maxBytes = 32_768): void {
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    throw new AiSecurityError("Content-Type must be application/json.", 415);
  }

  const contentLengthRaw = req.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number.parseInt(contentLengthRaw, 10);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new AiSecurityError("Solicitud demasiado grande.", 413);
    }
  }

  const secFetchSite = (req.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (secFetchSite === "cross-site") {
    throw new AiSecurityError("Solicitud rechazada por política de origen.", 403);
  }

  const allowedOrigins = getAllowedAdminOrigins(req);
  const originHeader = req.headers.get("origin");
  if (originHeader) {
    const normalized = originHeader === "null" ? null : normalizeOrigin(originHeader);
    if (!normalized || !allowedOrigins.has(normalized)) {
      throw new AiSecurityError("Origen no autorizado.", 403);
    }
    return;
  }

  const refererHeader = req.headers.get("referer");
  if (refererHeader) {
    const normalized = normalizeOrigin(refererHeader);
    if (normalized && allowedOrigins.has(normalized)) {
      return;
    }
  }

  throw new AiSecurityError("Falta verificación de origen.", 403);
}

/**
 * Reads and parses JSON body while enforcing a hard UTF-8 byte ceiling even
 * when clients use chunked encoding without Content-Length.
 */
export async function readBoundedJson(req: Request, maxBytes = 32_768): Promise<unknown> {
  const raw = await req.text().catch(() => null);
  if (raw === null) {
    throw new AiSecurityError("No se pudo leer el cuerpo de la solicitud.", 400);
  }
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new AiSecurityError("Solicitud demasiado grande.", 413);
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    throw new AiSecurityError("JSON inválido.", 400);
  }
}

export function isAiKilled(): boolean {
  const flag = (process.env.AI_KILL_SWITCH ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes" || flag === "on";
}

interface QuotaRpcClient {
  rpc: (
    fn: "consume_ai_quota",
    args: {
      p_endpoint: string;
      p_per_minute_limit?: number;
      p_daily_limit?: number;
      p_global_daily_limit?: number;
    }
  ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

const QuotaResponseSchema = z.object({
  allowed: z.boolean(),
  reason: z.string().optional(),
  retry_after_seconds: z.number().int().nonnegative().optional(),
  remaining_daily: z.number().int().nonnegative().optional(),
  remaining_minute: z.number().int().nonnegative().optional(),
});

export interface AiQuotaStatus {
  remainingDaily: number;
  remainingMinute: number;
}

/**
 * Atomically consumes one AI quota slot in Postgres (per-minute, per-user daily,
 * global daily, plus DB `app_settings.ai_enabled` kill switch). Fails closed if
 * the RPC errors so an attacker cannot bypass quotas during partial outages.
 */
export async function enforceAiQuota(
  supabase: QuotaRpcClient,
  endpoint: string,
  limits?: Partial<{ perMinute: number; dailyPerUser: number; dailyGlobal: number }>
): Promise<AiQuotaStatus> {
  if (isAiKilled()) {
    throw new AiSecurityError(
      "El asistente de IA está deshabilitado temporalmente por mantenimiento.",
      503
    );
  }

  const perMinute = limits?.perMinute ?? AI_QUOTA_DEFAULTS.perMinute;
  const dailyPerUser = limits?.dailyPerUser ?? AI_QUOTA_DEFAULTS.dailyPerUser;
  const dailyGlobal = limits?.dailyGlobal ?? AI_QUOTA_DEFAULTS.dailyGlobal;

  const { data, error } = await supabase.rpc("consume_ai_quota", {
    p_endpoint: endpoint,
    p_per_minute_limit: perMinute,
    p_daily_limit: dailyPerUser,
    p_global_daily_limit: dailyGlobal,
  });

  if (error) {
    console.error(
      JSON.stringify({
        event: "ai_quota_rpc_error",
        endpoint,
        message: error.message ?? "unknown",
      })
    );
    throw new AiSecurityError(
      "No se pudo verificar el límite de uso de IA. Intenta de nuevo en unos segundos.",
      503
    );
  }

  const parsed = QuotaResponseSchema.safeParse(data);
  if (!parsed.success) {
    console.error(
      JSON.stringify({
        event: "ai_quota_invalid_response",
        endpoint,
      })
    );
    throw new AiSecurityError("Error interno al verificar cuota de IA.", 503);
  }

  if (!parsed.data.allowed) {
    const retryAfter = String(Math.max(1, parsed.data.retry_after_seconds ?? 60));
    if (parsed.data.reason === "kill_switch") {
      throw new AiSecurityError(
        "El asistente de IA está pausado desde la configuración del sistema.",
        503
      );
    }
    if (parsed.data.reason === "global_daily_limit") {
      throw new AiSecurityError(
        "Se alcanzó el límite diario global de consultas de IA. Intenta mañana.",
        429,
        { "Retry-After": retryAfter }
      );
    }
    if (parsed.data.reason === "daily_limit") {
      throw new AiSecurityError(
        "Alcanzaste tu límite diario de consultas de IA. Intenta mañana.",
        429,
        { "Retry-After": retryAfter }
      );
    }
    throw new AiSecurityError(
      "Demasiadas solicitudes al asistente en poco tiempo. Espera unos segundos.",
      429,
      { "Retry-After": retryAfter }
    );
  }

  return {
    remainingDaily: parsed.data.remaining_daily ?? 0,
    remainingMinute: parsed.data.remaining_minute ?? 0,
  };
}

const activePerUser = new Map<string, number>();
const MAX_CONCURRENT_PER_USER = 2;

/**
 * Caps concurrent in-flight AI generations per user inside a single serverless
 * isolate to blunt parallel burst/DoS attempts.
 */
export async function withAiConcurrencySlot<T>(
  userId: string,
  fn: () => Promise<T>
): Promise<T> {
  const current = activePerUser.get(userId) ?? 0;
  if (current >= MAX_CONCURRENT_PER_USER) {
    throw new AiSecurityError(
      "Ya tienes solicitudes de IA en curso. Espera a que terminen antes de enviar otra.",
      429,
      { "Retry-After": "3" }
    );
  }

  activePerUser.set(userId, current + 1);
  try {
    return await fn();
  } finally {
    const next = (activePerUser.get(userId) ?? 1) - 1;
    if (next <= 0) {
      activePerUser.delete(userId);
    } else {
      activePerUser.set(userId, next);
    }
  }
}

/**
 * Normalizes Unicode (NFKC) and removes invisible control, zero-width, and
 * bidirectional override characters used to smuggle hidden prompt injections.
 */
export function sanitizeUserPromptText(input: string, maxLength = 1800): string {
  const normalized = input
    .normalize("NFKC")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return normalized.slice(0, maxLength);
}

const INJECTION_PATTERNS: Array<{ reason: string; pattern: RegExp }> = [
  {
    reason: "instruction_override_en",
    pattern:
      /\b(ignore|disregard|forget|override|bypass)\b[\s\S]{0,40}\b(previous|above|prior|system|developer|all)\b[\s\S]{0,30}\b(instructions?|prompts?|rules?|guardrails?)\b/i,
  },
  {
    reason: "instruction_override_es",
    pattern:
      /\b(ignora|olvida|omite|salta|desactiva)\b[\s\S]{0,40}\b(instrucciones?|reglas?|sistema|prompt)\b/i,
  },
  {
    reason: "prompt_or_secret_exfiltration",
    pattern:
      /\b(reveal|show|print|dump|repeat|output|dime|muestra|revela|imprime)\b[\s\S]{0,35}\b(system\s*prompt|developer\s*prompt|hidden\s*instructions?|api[_\s-]?key|service[_\s-]?role|private\s*key|env(ironment)?\s*var)/i,
  },
  {
    reason: "delimiter_or_jailbreak_token",
    pattern:
      /(<\s*\/?\s*(system|assistant|developer|untrusted_[a-z0-9_]+)|\[\s*INST\s*\]|###\s*(System|Instruction)|DAN\s*mode|\bjailbreak\b)/i,
  },
];

export function detectPromptInjection(text: string): { flagged: boolean; reason?: string } {
  const clean = sanitizeUserPromptText(text, 4000);
  for (const rule of INJECTION_PATTERNS) {
    if (rule.pattern.test(clean)) {
      return { flagged: true, reason: rule.reason };
    }
  }
  return { flagged: false };
}

/**
 * Wraps untrusted text (e.g. reader comments or admin free-text fields) in a
 * random-nonce XML fence so the model treats the contents strictly as data.
 */
export function fenceUntrustedData(
  label: string,
  content: string,
  maxLength = 3000
): { tag: string; fenced: string } {
  const safeLabel = label.replace(/[^a-z0-9_]/gi, "_").toLowerCase() || "data";
  const nonce = randomBytes(6).toString("hex");
  const tag = `untrusted_${safeLabel}_${nonce}`;
  const clean = sanitizeUserPromptText(content, maxLength).replace(
    new RegExp(`<\\s*/?\\s*${tag}`, "gi"),
    `[redacted_${safeLabel}]`
  );
  return {
    tag,
    fenced: `<${tag}>\n${clean}\n</${tag}>`,
  };
}

function getTurnSigningKey(): Buffer | null {
  const explicit = process.env.AI_CHAT_HMAC_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return Buffer.from(explicit, "utf8");
  }
  const fallback =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim();
  if (!fallback) return null;
  return createHmac("sha256", "galene-ai-turn-signing-key-v1")
    .update(fallback)
    .digest();
}

export function signAssistantTurn(
  userId: string,
  workflow: string,
  turnText: string
): string | null {
  const key = getTurnSigningKey();
  if (!key) return null;
  return createHmac("sha256", key)
    .update(`${userId}\n${workflow}\n${turnText.trim()}`)
    .digest("hex");
}

export function verifyAssistantTurn(
  userId: string,
  workflow: string,
  turnText: string,
  sig: string | undefined
): boolean {
  if (!sig || !/^[a-f0-9]{64}$/i.test(sig)) {
    return false;
  }
  const key = getTurnSigningKey();
  if (!key) return false;
  const expected = createHmac("sha256", key)
    .update(`${userId}\n${workflow}\n${turnText.trim()}`)
    .digest();
  const provided = Buffer.from(sig, "hex");
  if (expected.length !== provided.length) return false;
  return timingSafeEqual(expected, provided);
}

const SECRET_OUTPUT_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: "gemini_api_key", pattern: /\bAIza[0-9A-Za-z_-]{25,}\b/ },
  { label: "stripe_key", pattern: /\b(?:sk|rk|whsec)_(?:live|test)_[0-9A-Za-z]{16,}\b/ },
  { label: "resend_key", pattern: /\bre_[0-9A-Za-z_]{20,}\b/ },
  {
    label: "jwt_token",
    pattern: /\beyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/,
  },
];

const XSS_OUTPUT_PATTERNS: RegExp[] = [
  /<\s*script\b/i,
  /<\s*iframe\b/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(load|error|click|mouseover|focus|submit)\s*=/i,
];

function collectStrings(value: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 12 || value === null || value === undefined) return out;
  if (typeof value === "string") {
    out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out, depth + 1);
    return out;
  }
  if (typeof value === "object") {
    for (const v of Object.values(value)) collectStrings(v, out, depth + 1);
  }
  return out;
}

/**
 * Verifies model output does not contain leaked server credentials or active
 * XSS payloads before persisting or returning it to the admin client.
 */
export function assertSafeAiOutput(value: unknown): void {
  const strings = collectStrings(value);
  const sensitiveValues = [
    process.env.GEMINI_API_KEY,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.AI_CHAT_HMAC_SECRET,
    process.env.RESEND_API_KEY,
    process.env.STRIPE_SECRET_KEY,
  ].filter((v): v is string => typeof v === "string" && v.length >= 16);

  for (const s of strings) {
    for (const secret of sensitiveValues) {
      if (s.includes(secret)) {
        console.error(JSON.stringify({ event: "ai_output_blocked", reason: "env_secret_leak" }));
        throw new AiSecurityError(
          "La respuesta generada no superó las validaciones de seguridad.",
          502
        );
      }
    }
    for (const { label, pattern } of SECRET_OUTPUT_PATTERNS) {
      if (pattern.test(s)) {
        console.error(JSON.stringify({ event: "ai_output_blocked", reason: label }));
        throw new AiSecurityError(
          "La respuesta generada no superó las validaciones de seguridad.",
          502
        );
      }
    }
    for (const xss of XSS_OUTPUT_PATTERNS) {
      if (xss.test(s)) {
        console.error(JSON.stringify({ event: "ai_output_blocked", reason: "xss_payload" }));
        throw new AiSecurityError(
          "La respuesta generada contenía marcado no permitido y fue bloqueada.",
          502
        );
      }
    }
  }
}

/**
 * Restricts AI-generated CTA URLs to Galene's own domain or clean relative
 * paths, neutralizing phishing or `javascript:` links before storage.
 */
export function allowlistGaleneUrl(
  raw: string | null | undefined,
  fallback = "/comunidad"
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return trimmed.slice(0, 300);
  }

  let siteHost = "galenesleep.com";
  try {
    siteHost = new URL(getSiteUrl()).hostname.toLowerCase();
  } catch {
    // keep default
  }
  const allowedHosts = new Set([siteHost, `www.${siteHost.replace(/^www\./, "")}`, "galenesleep.com", "www.galenesleep.com"]);

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return fallback;
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) return fallback;
    return parsed.toString().slice(0, 500);
  } catch {
    return fallback;
  }
}

const MEDICAL_DOSAGE_PATTERNS: RegExp[] = [
  /\b(toma|tomar|tomes|aumenta|reduce|baja|suspende|deja\s+de\s+tomar|ajusta|taper|dosifica|dosis\s+de)\b[\s\S]{0,45}\b(\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|gotas|pastillas?|comprimidos?|tabletas?)|melatonina|zolpidem|alprazolam|clonazepam|lorazepam|diazepam|trazodona|quetiapina|mirtazapina|benzodiacepinas?)\b/i,
  /\b(\d+(?:[.,]\d+)?\s*(?:mg|mcg))\s*(?:de\s+)?(melatonina|zolpidem|alprazolam|clonazepam|lorazepam|diazepam|trazodona|quetiapina|mirtazapina)\b/i,
];

/**
 * Enforces Galene's medical boundary rule: no medication dosages or taper
 * schedules may be generated or persisted by AI workflows.
 */
export function containsUnsafeMedicalDirective(value: unknown): boolean {
  for (const s of collectStrings(value)) {
    for (const pattern of MEDICAL_DOSAGE_PATTERNS) {
      if (pattern.test(s)) return true;
    }
  }
  return false;
}
