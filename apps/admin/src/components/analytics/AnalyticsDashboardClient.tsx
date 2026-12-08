"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  MousePointerClick,
  Smartphone,
  Sparkles,
  Users,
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
  const [utmSource, setUtmSource] = useState<string>("instagram");
  const [utmSlug, setUtmSlug] = useState<string>("antifaz-seda");
  const [utmPath, setUtmPath] = useState<string>("/");
  const [copiedUrl, setCopiedUrl] = useState(false);

  const visitors = windowKey === "7d" ? posthog.visitors7d : posthog.visitors30d;
  const pageviews = windowKey === "7d" ? posthog.pageviews7d : posthog.pageviews30d;
  const waitlist = windowKey === "7d" ? waitlist7d : waitlist30d;
  const orders = windowKey === "7d" ? orders7d : orders30d;

  const waitlistRate = visitors > 0 ? ((waitlist / visitors) * 100).toFixed(1) : null;
  const orderRate = visitors > 0 ? ((orders / visitors) * 100).toFixed(1) : null;

  const visibleDaily = useMemo(() => {
    const slice = windowKey === "7d" ? posthog.daily30d.slice(-7) : posthog.daily30d.slice(-15);
    const maxVal = Math.max(1, ...slice.map((d) => d.visitors));
    return { slice, maxVal };
  }, [posthog.daily30d, windowKey]);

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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A6528]">
            Galene · PostHog + Conversión
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-medium tracking-tight text-fg">
            Analítica
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Visitas reales de tu sitio, páginas más vistas, canales y embudo hacia lista de espera
            y compras.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-border bg-bg-subtle p-0.5">
            {(["7d", "30d"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setWindowKey(k)}
                className={`h-8 rounded-md px-3 text-xs font-medium transition ${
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-3.5 font-semibold text-[#F6F1E9] transition hover:bg-[#23284A]"
          >
            <span>Abrir PostHog</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#E9CD92]" />
          </a>
        </div>
      </div>

      {/* PostHog connection status banner if personal API key isn't set yet */}
      {!posthog.configured && (
        <div className="rounded-2xl border border-[#D8C5A0] bg-[#F4EFE6] p-4 text-xs leading-relaxed text-[#1F2340]">
          <p className="font-semibold">
            Tu web ya está enviando eventos a PostHog — falta 1 paso para ver las gráficas aquí:
          </p>
          <p className="mt-1 text-[#5A6B7E]">
            Agrega <code className="font-mono text-[#1F2340]">POSTHOG_PERSONAL_API_KEY</code> (de
            PostHog → Personal API Keys, permiso <em>Query Read</em>) y{" "}
            <code className="font-mono text-[#1F2340]">POSTHOG_PROJECT_ID</code> en Vercel (
            <strong>galene-admin</strong>). Mientras tanto, abajo ya ves tus conversiones y UTMs en
            vivo.
          </p>
        </div>
      )}

      {posthog.error && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          {posthog.error}
        </div>
      )}

      {/* 4 Funnel KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Visitantes únicos
            </p>
            <Globe className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">
            {posthog.configured ? visitors.toLocaleString("es-CO") : "—"}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {posthog.configured
              ? `${pageviews.toLocaleString("es-CO")} vistas de página`
              : "Conecta PostHog para verlo en vivo"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Lista de espera
            </p>
            <Users className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">{waitlist}</p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {waitlistRate ? `${waitlistRate}% de conversión desde visitas` : "Registros en este período"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              Compras tienda
            </p>
            <Sparkles className="h-4 w-4 text-[#8A6528]" />
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">{orders}</p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {orderRate ? `${orderRate}% de conversión a compra` : "Pedidos pagados en este período"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
              {posthog.mobileSharePct !== null ? "Tráfico móvil" : "Clics a aliados (30d)"}
            </p>
            {posthog.mobileSharePct !== null ? (
              <Smartphone className="h-4 w-4 text-[#8A6528]" />
            ) : (
              <MousePointerClick className="h-4 w-4 text-[#8A6528]" />
            )}
          </div>
          <p className="mt-2 font-serif text-2xl font-medium text-fg">
            {posthog.mobileSharePct !== null ? `${posthog.mobileSharePct}%` : partnerClicks30d}
          </p>
          <p className="mt-1.5 text-xs text-fg-muted">
            {posthog.mobileSharePct !== null
              ? `${partnerClicks30d} clics salientes a La Selección (30d)`
              : "Clics salientes hacia marcas de La Selección"}
          </p>
        </div>
      </div>

      {/* Live Daily Traffic Chart (when PostHog has data) */}
      {posthog.configured && visibleDaily.slice.length > 0 && (
        <section className="rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#8A6528]" />
              <h2 className="text-sm font-semibold text-fg">Visitantes por día</h2>
            </div>
            <span className="text-[11px] text-fg-muted">Datos en vivo desde PostHog</span>
          </div>

          <div className="mt-5 flex h-40 items-end gap-2">
            {visibleDaily.slice.map((d) => {
              const pct =
                d.visitors > 0 ? Math.max(8, Math.round((d.visitors / visibleDaily.maxVal) * 100)) : 2;
              const shortLabel = d.day.slice(5);
              return (
                <div
                  key={d.day}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  title={`${d.day}: ${d.visitors} visitantes · ${d.pageviews} vistas`}
                >
                  <span className="text-[10px] font-medium text-fg-muted opacity-0 transition group-hover:opacity-100">
                    {d.visitors}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        d.visitors > 0
                          ? "bg-[#B8893E] group-hover:bg-[#161A31]"
                          : "bg-border/60"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="truncate text-[10px] text-fg-muted">{shortLabel}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2-Column Insights: Top Pages + Traffic Sources / UTM Attribution */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top Pages (PostHog) */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div>
            <h2 className="text-sm font-semibold text-fg">Páginas más visitadas (30 días)</h2>
            <p className="text-xs text-fg-muted">Qué están leyendo o mirando más en tu sitio.</p>
          </div>

          {posthog.topPages30d.length === 0 ? (
            <p className="py-8 text-center text-xs text-fg-muted">
              {posthog.configured
                ? "Aún no hay visitas registradas en los últimos 30 días."
                : "Conecta POSTHOG_PERSONAL_API_KEY para ver tus páginas más vistas."}
            </p>
          ) : (
            <div className="space-y-3">
              {posthog.topPages30d.map((p) => {
                const maxViews = Math.max(1, posthog.topPages30d[0]?.views ?? 1);
                const widthPct = Math.max(6, Math.round((p.views / maxViews) * 100));
                return (
                  <div key={p.path} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-mono text-fg">{p.path}</span>
                      <span className="shrink-0 font-semibold text-fg">
                        {p.views} vistas · {p.visitors} pers.
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-bg-subtle">
                      <div
                        className="h-full rounded-full bg-[#B8893E]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Channels & UTM Attribution */}
        <section className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-fg">De dónde llegan tus clientas</h2>
              <p className="text-xs text-fg-muted">
                {posthog.sources30d.length > 0
                  ? "Canales principales en PostHog (30 días)."
                  : "Atribución por enlace UTM en lista de espera y compras."}
              </p>
            </div>
            <Link href="/people" className="text-xs font-medium text-[#8A6528] hover:underline">
              Ver personas →
            </Link>
          </div>

          {posthog.sources30d.length > 0 ? (
            <div className="divide-y divide-border">
              {posthog.sources30d.map((s) => (
                <div
                  key={s.source}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <span className="font-medium text-fg">{s.source}</span>
                  <span className="font-mono text-fg-muted">
                    {s.visitors} visitantes · {s.views} vistas
                  </span>
                </div>
              ))}
            </div>
          ) : attribution.length > 0 ? (
            <div className="divide-y divide-border">
              {attribution.slice(0, 8).map((row) => (
                <div
                  key={`${row.channel}-${row.campaign}`}
                  className="flex items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-fg">{row.campaign}</p>
                    <p className="text-[11px] text-fg-muted">{row.channel}</p>
                  </div>
                  <span className="shrink-0 font-mono text-fg">
                    {row.waitlist} espera · {row.orders} compras
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-fg-muted">
              Usa el creador de enlaces abajo para medir qué publicación de Instagram o TikTok trae
              más visitas.
            </p>
          )}
        </section>
      </div>

      {/* Spanish Galene UTM Link Builder */}
      <section className="rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340]">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[#8A6528]" />
          <h2 className="text-sm font-semibold">Creador de enlaces para redes y campañas</h2>
        </div>
        <p className="mt-1 text-xs text-[#5A6B7E]">
          Usa este enlace en tu bio de Instagram, TikTok o historias para saber exactamente qué
          contenido trae visitas y ventas.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#5A6B7E]">Canal</label>
            <select
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
            >
              {UTM_CHANNELS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#5A6B7E]">
              Página de destino
            </label>
            <input
              type="text"
              value={utmPath}
              onChange={(e) => setUtmPath(e.target.value)}
              placeholder="/ o /tienda/antifaz-de-seda"
              className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#5A6B7E]">
              Nombre del video o post
            </label>
            <input
              type="text"
              value={utmSlug}
              onChange={(e) => setUtmSlug(e.target.value)}
              placeholder="ej. rutina-4am"
              className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[#E6E0D6] bg-white px-3.5 py-2.5">
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-[#1F2340]">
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
      </section>
    </div>
  );
}
