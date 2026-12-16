"use client";

import { MediaUploadField } from "@/components/MediaUploadField";
import { getSiteUrl, DEFAULT_MEDIA_BASE_URL } from "@/lib/site";

type JsonObj = Record<string, unknown>;

const DEFAULTS = {
  es: {
    homeTitle: "Galene — Noches en calma. Días enteros.",
    homeDescription:
      "La casa del descanso femenino. Diario de las 4am, lecciones breves y descanso pensado para mujeres.",
    titleTemplate: "%s · Galene",
    siteName: "Galene",
    sampleSubpage: "Comunidad",
  },
  en: {
    homeTitle: "Galene — Calm nights. Whole days.",
    homeDescription:
      "The home of women's rest. The 4am Journal, short lessons, and calm built for women.",
    titleTemplate: "%s · Galene",
    siteName: "Galene",
    sampleSubpage: "Community",
  },
} as const;

function asStr(obj: JsonObj, key: string): string {
  const v = obj[key];
  return typeof v === "string" ? v : "";
}

function formatPreviewTitle(pageTitle: string, template: string): string {
  const cleanTemplate = template.trim() || "%s · Galene";
  return cleanTemplate.includes("%s")
    ? cleanTemplate.replace("%s", pageTitle)
    : `${pageTitle} · ${cleanTemplate}`;
}

function buildPublicMediaUrl(key: string): string | null {
  const clean = key.trim().replace(/^\/+/, "");
  if (!clean) return null;
  const base =
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_MEDIA_BASE_URL;
  return `${base}/${clean}`;
}

export function SiteSeoEditor({
  locale,
  draft,
  disabled,
  webBaseUrl,
  onChange,
}: {
  locale: "es" | "en";
  draft: JsonObj;
  disabled: boolean;
  webBaseUrl: string;
  onChange: (field: string, value: unknown) => void;
}) {
  const def = DEFAULTS[locale];
  const homeTitle = asStr(draft, "home_title");
  const homeDescription = asStr(draft, "home_description");
  const titleTemplate = asStr(draft, "title_template");
  const siteName = asStr(draft, "site_name");
  const ogImageKey = asStr(draft, "og_image_key");

  const effectiveTitle = homeTitle.trim() || def.homeTitle;
  const effectiveDescription = homeDescription.trim() || def.homeDescription;
  const effectiveTemplate = titleTemplate.trim() || def.titleTemplate;
  const effectiveSiteName = siteName.trim() || def.siteName;
  const ogImageUrl = ogImageKey ? buildPublicMediaUrl(ogImageKey) : null;

  const descLen = homeDescription.length;
  const descCounterTone =
    descLen > 160
      ? "text-red-500 font-medium"
      : descLen >= 145
        ? "text-amber-500"
        : "text-fg-muted";

  const cleanOrigin = (webBaseUrl || getSiteUrl()).replace(/\/+$/, "");
  const displayDomain = cleanOrigin.replace(/^https?:\/\//, "");
  const displayUrl = locale === "en" ? `${cleanOrigin}/en` : cleanOrigin;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      {/* Left column: 3 fields + 1 image (+ optional OG site name) */}
      <div className="space-y-4">
        <label className="block space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-fg">Título de inicio</span>
            <span className="text-[11px] text-fg-muted">Ideal ≤ 60 caracteres</span>
          </div>
          <input
            type="text"
            maxLength={120}
            disabled={disabled}
            placeholder={def.homeTitle}
            value={homeTitle}
            onChange={(e) => onChange("home_title", e.target.value)}
            className="min-h-[40px] w-full rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none disabled:opacity-60"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-fg">Descripción para Google</span>
            <span className={`tabular-nums text-[11px] ${descCounterTone}`}>
              {descLen} / 160
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={160}
            disabled={disabled}
            placeholder={def.homeDescription}
            value={homeDescription}
            onChange={(e) => onChange("home_description", e.target.value)}
            className="w-full rounded-md border border-border bg-bg-subtle px-3 py-2 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <p className="text-[11px] text-fg-muted">
            Aparece debajo del título en Google y cuando una página no tiene descripción propia.
          </p>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-fg">Plantilla para otras páginas</span>
          <input
            type="text"
            maxLength={80}
            disabled={disabled}
            placeholder={def.titleTemplate}
            value={titleTemplate}
            onChange={(e) => onChange("title_template", e.target.value)}
            className="min-h-[40px] w-full rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none disabled:opacity-60"
          />
          <p className="text-[11px] text-fg-muted">
            Usa <code className="rounded bg-bg-subtle px-1 py-0.5">%s</code> donde va el nombre de
            la página (ej.{" "}
            <span className="text-fg">
              {formatPreviewTitle(def.sampleSubpage, effectiveTemplate)}
            </span>
            ).
          </p>
        </label>

        <div className="space-y-2">
          <MediaUploadField
            kind="site_og"
            entityId={`seo_${locale}`}
            visibility="free"
            accept="image/jpeg,image/png,image/webp,image/avif"
            label="Imagen social por defecto (1200 × 630)"
            hint="Se muestra al compartir en WhatsApp, iMessage, Instagram o X."
            currentKey={ogImageKey || null}
            disabled={disabled}
            onUploaded={(res) => onChange("og_image_key", res.key)}
          />
          {ogImageUrl && !disabled && (
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-mono text-[11px] text-fg-muted">{ogImageKey}</span>
              <button
                type="button"
                onClick={() => onChange("og_image_key", "")}
                className="shrink-0 text-xs text-red-500 hover:underline"
              >
                Quitar imagen
              </button>
            </div>
          )}
        </div>

        <details className="rounded-md border border-border bg-bg-subtle/40 px-3 py-2">
          <summary className="cursor-pointer select-none text-xs font-medium text-fg-muted hover:text-fg">
            Opciones avanzadas (nombre del sitio en redes)
          </summary>
          <div className="mt-3">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-fg">Nombre del sitio (OG / Twitter)</span>
              <input
                type="text"
                maxLength={60}
                disabled={disabled}
                placeholder={def.siteName}
                value={siteName}
                onChange={(e) => onChange("site_name", e.target.value)}
                className="min-h-[38px] w-full rounded-md border border-border bg-bg px-3 text-sm text-fg placeholder:text-fg-muted/60 focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </label>
          </div>
        </details>
      </div>

      {/* Right column: Google Search Preview + Social Card Preview */}
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-bg-subtle/40 p-4 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            Vista previa en Google ({locale.toUpperCase()})
          </p>

          <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 text-left shadow-sm">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1F2340] font-serif text-sm font-medium text-[#F6F1E9]"
              >
                G
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[13px] font-medium text-[#202124]">
                  {effectiveSiteName}
                </p>
                <p className="truncate text-[12px] text-[#4D5156]">{displayUrl}</p>
              </div>
            </div>

            <p className="mt-2 line-clamp-2 text-[19px] font-normal leading-[1.3] text-[#1A0DAB]">
              {effectiveTitle}
            </p>
            <p className="mt-1 line-clamp-3 text-[13px] leading-[1.5] text-[#4D5156]">
              {effectiveDescription}
            </p>
          </div>

          <p className="text-[11px] text-fg-muted">
            Subpáginas:{" "}
            <span className="font-medium text-fg">
              {formatPreviewTitle(def.sampleSubpage, effectiveTemplate)}
            </span>
          </p>
        </div>

        <div className="rounded-lg border border-border bg-bg-subtle/40 p-4 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            Tarjeta al compartir (WhatsApp / X)
          </p>
          <div className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-sm">
            {ogImageUrl ? (
              <div className="aspect-[1200/630] w-full overflow-hidden bg-[#161A31]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ogImageUrl}
                  alt="Vista previa imagen social"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex aspect-[1200/630] w-full items-center justify-center bg-[#161A31] px-4 text-center">
                <p className="text-xs text-[#C9CFD6]">
                  Sin imagen cargada aún (1200 × 630 px recomendado)
                </p>
              </div>
            )}
            <div className="space-y-0.5 border-t border-[#E5E7EB] px-3.5 py-2.5 text-left">
              <p className="truncate text-[11px] uppercase tracking-wider text-[#6B7280]">
                {displayDomain}
              </p>
              <p className="truncate text-[13px] font-semibold text-[#111827]">
                {effectiveTitle}
              </p>
              <p className="line-clamp-2 text-[12px] text-[#4B5563]">
                {effectiveDescription}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
