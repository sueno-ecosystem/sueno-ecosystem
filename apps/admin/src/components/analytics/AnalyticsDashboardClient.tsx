"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
} from "lucide-react";
import type { PostHogAnalyticsSnapshot } from "@/lib/posthog";
import { slugify } from "@/lib/format";

export interface AttributionRow {
  channel: string;
  campaign: string;
  waitlist: number;
  orders: number;
}

const UTM_CHANNELS = [
  { key: "instagram", label: "Instagram" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
  { key: "newsletter", label: "Newsletter" },
  { key: "whatsapp", label: "WhatsApp" },
] as const;

/** Turn raw URL paths into friendly Spanish names a founder immediately understands. */
function friendlyPageName(rawPath: string): { title: string; subtitle: string } {
  const path = rawPath.split("?")[0].replace(/\/+$/, "") || "/";
  if (path === "/") return { title: "Portada principal", subtitle: "/" };
  if (path === "/tienda") return { title: "Tienda Galene", subtitle: "/tienda" };
  if (path.startsWith("/tienda/")) {
    const slug = path.replace("/tienda/", "").replace(/-/g, " ");
    const nice = slug.charAt(0).toUpperCase() + slug.slice(1);
    return { title: nice, subtitle: "Producto en tienda" };
  }
  if (path === "/diario" || path === "/comunidad") {
    return { title: "Diario de las 4am", subtitle: path };
  }
  if (path.startsWith("/diario/") || path.startsWith("/comunidad/")) {
    const slug = path.split("/").pop()?.replace(/-/g, " ") ?? "";
    const nice = slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : "Publicación";
    return { title: nice, subtitle: "Artículo del Diario" };
  }
  if (path === "/join" || path === "/unete") return { title: "Página de registro", subtitle: path };
  if (path === "/thanks" || path === "/gracias") return { title: "Confirmación de compra", subtitle: path };
  return { title: path, subtitle: "Página del sitio" };
}

/** Turn raw domains/UTM sources into friendly channel names. */
function friendlySourceName(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s || s === "directo" || s === "$direct") return "Entrada directa";
  if (s.includes("instagram")) return "Instagram";
  if (s.includes("tiktok")) return "TikTok";
  if (s.includes("google")) return "Google";
  if (s.includes("youtube") || s.includes("youtu.be")) return "YouTube";
  if (s.includes("facebook") || s.includes("fb.")) return "Facebook";
  if (s.includes("whatsapp")) return "WhatsApp";
  if (s.includes("newsletter") || s.includes("email")) return "Newsletter";
  return raw;
}

export function AnalyticsDashboardClient({
  posthog,
  posthogDashboardUrl,
  defaultSiteUrl,
  waitlist7d,
  waitlist30d,
  orders7d,
  orders30d,
  partnerClicks30d,
  attribution,
}: {
  posthog: PostHogAnalyticsSnapshot;
  posthogDashboardUrl: string | null;
  defaultSiteUrl: string;
  waitlist7d: number;
  waitlist30d: number;
  orders7d: number;
  orders30d: number;
  partnerClicks30d: number;
  attribution: AttributionRow[];
}) {
  const [windowKey, setWindowKey] = useState<"7d" | "30d">("30d");
  const [linkToolOpen, setLinkToolOpen] = useState(false);
  const [utmSource, setUtmSource] = useState<string>("instagram");
  const [utmSlug, setUtmSlug] = useState<string>("antifaz-seda");
  const [utmPath, setUtmPath] = useState<string>("/");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const periodLabel = windowKey === "7d" ? "los últimos 7 días" : "los últimos 30 días";
  const visitors = windowKey === "7d" ? posthog.visitors7d : posthog.visitors30d;
  const waitlist = windowKey === "7d" ? waitlist7d : waitlist30d;
  const orders = windowKey === "7d" ? orders7d : orders30d;

  const waitlistRate = visitors > 0 ? Math.round((waitlist / visitors) * 1000) / 10 : null;
  const orderRate = visitors > 0 ? Math.round((orders / visitors) * 1000) / 10 : null;

  const visibleDaily = useMemo(() => {
    const slice = windowKey === "7d" ? posthog.daily30d.slice(-7) : posthog.daily30d.slice(-14);
    const maxVal = Math.max(1, ...slice.map((d) => d.visitors));
    return { slice, maxVal };
  }, [posthog.daily30d, windowKey]);

  // Plain-Spanish 1-sentence morning summary
  const summarySentence = useMemo(() => {
    if (!posthog.configured) {
      return `En ${periodLabel}, ${waitlist} ${
        waitlist === 1 ? "persona dejó su correo" : "personas dejaron su correo"
      } y se completaron ${orders} ${orders === 1 ? "compra" : "compras"} en la tienda.`;
    }
    if (visitors === 0 && waitlist === 0 && orders === 0) {
      return `Aún no hay visitas registradas en ${periodLabel}. Cuando compartas el enlace en redes, aquí verás todo en vivo.`;
    }
    return `En ${periodLabel} entraron ${visitors.toLocaleString("es-CO")} personas, ${waitlist} dejaron su correo y ${orders} ${
      orders === 1 ? "compró" : "compraron"
    } en la tienda.`;
  }, [posthog.configured, periodLabel, visitors, waitlist, orders]);

  const cleanSlug = slugify(utmSlug) || "campana";
  const normalizedBase = defaultSiteUrl.replace(/\/+$/, "");
  const normalizedPath = utmPath.startsWith("/") ? utmPath : `/${utmPath}`;
  const trackedUrl = `${normalizedBase}${normalizedPath}?utm_source=${utmSource}&utm_medium=social&utm_campaign=galene&utm_content=${cleanSlug}`;

  async function copyTrackedUrl() {
    try {
      await navigator.clipboard.writeText(trackedUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Calm Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A6528]">
            Resumen de tu sitio
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-medium tracking-tight text-fg">
            Cómo va Galene
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-bg-subtle p-0.5">
            {(["7d", "30d"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setWindowKey(k)}
                className={`h-8 rounded-lg px-3.5 text-xs font-medium transition ${
                  windowKey === k
                    ? "bg-[#161A31] text-[#E9CD92]"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {k === "7d" ? "7 días" : "30 días"}
              </button>
            ))}
          </div>

          <a
            href={posthogDashboardUrl || "https://us.posthog.com"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent"
          >
            <span>PostHog</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#8A6528]" />
          </a>
        </div>
      </div>

      {/* Hero Morning Note + Simple 3-Step Story Funnel */}
      <section className="rounded-3xl border border-[#E6D9C2] bg-[#FBF8F3] p-6 text-[#1F2340] shadow-xs sm:p-7">
        <p className="font-serif text-xl leading-snug text-[#1F2340] sm:text-2xl">
          {summarySentence}
        </p>

        {/* 3-Step Visual Journey: Visitaron -> Dejaron correo -> Compraron */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {/* Step 1 */}
          <div className="relative rounded-2xl border border-[#E6D9C2] bg-white p-5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6528]">
              1 · Visitaron el sitio
            </span>
            <p className="mt-2 font-serif text-4xl font-medium text-[#1F2340]">
              {posthog.configured ? visitors.toLocaleString("es-CO") : "—"}
            </p>
            <p className="mt-1.5 text-xs text-[#5A6B7E]">
              {posthog.configured
                ? posthog.mobileSharePct !== null
                  ? `${posthog.mobileSharePct}% entraron desde celular`
                  : "Personas distintas"
                : "Esperando conexión con PostHog"}
            </p>
            <ArrowRight className="pointer-events-none absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-[#FBF8F3] p-0.5 text-[#B8893E] sm:block" />
          </div>

          {/* Step 2 */}
          <Link
            href="/people"
            className="relative rounded-2xl border border-[#E6D9C2] bg-white p-5 transition hover:border-[#B8893E]"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A6528]">
              2 · Dejaron su correo
            </span>
            <p className="mt-2 font-serif text-4xl font-medium text-[#1F2340]">{waitlist}</p>
            <p className="mt-1.5 text-xs text-[#5A6B7E]">
              {waitlistRate !== null
                ? `${waitlistRate}% de quienes visitaron`
                : "En lista de espera"}
            </p>
            <ArrowRight className="pointer-events-none absolute -right-3 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-[#FBF8F3] p-0.5 text-[#B8893E] sm:block" />
          </Link>

          {/* Step 3 */}
          <Link
            href="/orders"
            className="rounded-2xl border border-[#E6D9C2] bg-[#161A31] p-5 text-[#F6F1E9] transition hover:opacity-95"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E9CD92]">
              3 · Compraron
            </span>
            <p className="mt-2 font-serif text-4xl font-medium text-[#F6F1E9]">{orders}</p>
            <p className="mt-1.5 text-xs text-[#C9CFD6]">
              {orderRate !== null
                ? `${orderRate}% de quienes visitaron`
                : "Pedidos pagados en la tienda"}
            </p>
          </Link>
        </div>

        {/* Simple daily rhythm bar chart inside the same calm card */}
        {posthog.configured && visibleDaily.slice.length > 0 && (
          <div className="mt-6 border-t border-[#E6D9C2] pt-5">
            <div className="flex items-center justify-between text-xs text-[#5A6B7E]">
              <span className="font-medium text-[#1F2340]">Visitas día por día</span>
              <span>Pasa el cursor sobre cada barra para ver el detalle</span>
            </div>
            <div className="mt-4 flex h-32 items-end gap-2">
              {visibleDaily.slice.map((d) => {
                const pct =
                  d.visitors > 0
                    ? Math.max(10, Math.round((d.visitors / visibleDaily.maxVal) * 100))
                    : 4;
                const dayLabel = d.day.slice(5);
                return (
                  <div
                    key={d.day}
                    className="group flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`${d.day}: ${d.visitors} personas`}
                  >
                    <span className="text-[10px] font-semibold text-[#1F2340] opacity-0 transition group-hover:opacity-100">
                      {d.visitors}
                    </span>
                    <div className="flex w-full flex-1 items-end">
                      <div
                        className={`w-full rounded-t-md transition ${
                          d.visitors > 0
                            ? "bg-[#B8893E] group-hover:bg-[#161A31]"
                            : "bg-[#E6DFD3]"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-[#5A6B7E]">{dayLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!posthog.configured && (
          <p className="mt-4 text-xs text-[#5A6B7E]">
            Cuando actives <code className="font-mono">POSTHOG_PERSONAL_API_KEY</code> en Vercel
            (Preview + Production), el paso 1 y la gráfica diaria aparecerán aquí automáticamente.
          </p>
        )}
        {posthog.error && (
          <p className="mt-4 text-xs text-amber-700">{posthog.error}</p>
        )}
      </section>

      {/* 2 Simple Answer Cards: What they love + Where they come from */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Card 1: Qué están mirando más */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div>
            <h2 className="font-serif text-xl font-medium text-fg">Qué están mirando más</h2>
            <p className="text-xs text-fg-muted">Las páginas favoritas de los últimos 30 días.</p>
          </div>

          {posthog.topPages30d.length === 0 ? (
            <p className="py-6 text-xs text-fg-muted">
              Aún no hay suficientes visitas para mostrar el ranking de páginas.
            </p>
          ) : (
            <div className="space-y-3">
              {posthog.topPages30d.slice(0, 5).map((p) => {
                const nice = friendlyPageName(p.path);
                const maxV = Math.max(1, posthog.topPages30d[0]?.visitors ?? 1);
                const pct = Math.max(8, Math.round((p.visitors / maxV) * 100));
                return (
                  <div key={p.path} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-fg">{nice.title}</p>
                        <p className="text-[11px] text-fg-muted">{nice.subtitle}</p>
                      </div>
                      <span className="shrink-0 font-semibold text-fg">
                        {p.visitors} {p.visitors === 1 ? "persona" : "personas"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className="h-full rounded-full bg-[#B8893E]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Card 2: De dónde llegan */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-xl font-medium text-fg">De dónde llegan</h2>
              <p className="text-xs text-fg-muted">
                Redes o canales que traen personas a Galene.
              </p>
            </div>
            {partnerClicks30d > 0 && (
              <span className="rounded-full bg-bg-subtle px-2.5 py-1 text-[11px] font-medium text-fg-muted">
                {partnerClicks30d} clics a aliados
              </span>
            )}
          </div>

          {posthog.sources30d.length > 0 ? (
            <div className="space-y-3">
              {posthog.sources30d.slice(0, 5).map((s) => {
                const maxS = Math.max(1, posthog.sources30d[0]?.visitors ?? 1);
                const pct = Math.max(8, Math.round((s.visitors / maxS) * 100));
                return (
                  <div key={s.source} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-fg">
                        {friendlySourceName(s.source)}
                      </span>
                      <span className="font-semibold text-fg">
                        {s.visitors} {s.visitors === 1 ? "persona" : "personas"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className="h-full rounded-full bg-[#161A31]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : attribution.length > 0 ? (
            <div className="divide-y divide-border">
              {attribution.slice(0, 5).map((row) => (
                <div
                  key={`${row.channel}-${row.campaign}`}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-fg">{friendlySourceName(row.channel)}</p>
                    <p className="text-[11px] text-fg-muted">{row.campaign}</p>
                  </div>
                  <span className="font-medium text-fg">{row.waitlist} registros</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-xs text-fg-muted">
              Cuando compartas enlaces en Instagram o TikTok, aquí verás cuál canal trae más gente.
            </p>
          )}
        </section>
      </div>

      {/* Collapsible Simple Link Generator for Instagram / TikTok */}
      <div className="rounded-2xl border border-border bg-bg-subtle">
        <button
          type="button"
          onClick={() => setLinkToolOpen((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Link2 className="h-4 w-4 text-[#8A6528]" />
            <div>
              <p className="text-xs font-semibold text-fg">
                Crear enlace medible para Instagram o TikTok
              </p>
              <p className="text-[11px] text-fg-muted">
                Opcional · te permite saber exactamente qué video o historia trajo más visitas.
              </p>
            </div>
          </div>
          {linkToolOpen ? (
            <ChevronUp className="h-4 w-4 text-fg-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-fg-muted" />
          )}
        </button>

        {linkToolOpen && (
          <div className="space-y-3 border-t border-border p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-fg-muted">Red social</label>
                <select
                  value={utmSource}
                  onChange={(e) => setUtmSource(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs text-fg focus:border-accent focus:outline-none"
                >
                  {UTM_CHANNELS.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-fg-muted">
                  A dónde lleva
                </label>
                <input
                  type="text"
                  value={utmPath}
                  onChange={(e) => setUtmPath(e.target.value)}
                  placeholder="/ o /tienda/antifaz-de-seda"
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs text-fg focus:border-accent focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-fg-muted">
                  Nombre de tu video o historia
                </label>
                <input
                  type="text"
                  value={utmSlug}
                  onChange={(e) => setUtmSlug(e.target.value)}
                  placeholder="ej. rutina-noche"
                  className="h-9 w-full rounded-lg border border-border bg-bg px-3 text-xs text-fg focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-bg px-3.5 py-2.5">
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-fg">
                {trackedUrl}
              </code>
              <button
                type="button"
                onClick={() => void copyTrackedUrl()}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#161A31] px-3 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A]"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#E9CD92]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#E9CD92]" />
                    <span>Copiar enlace</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
