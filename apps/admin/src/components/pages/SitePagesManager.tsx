"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Eye, Lock, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import type { Database, Json } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";
import { AdminPreviewModal } from "@/components/AdminPreviewModal";
import { PodcastManager } from "@/components/podcast/PodcastManager";
import { SiteSeoEditor } from "@/components/pages/SiteSeoEditor";

type SiteContentRow = Database["public"]["Tables"]["site_content"]["Row"];
type PodcastShowRow = Database["public"]["Tables"]["podcast_show"]["Row"];

interface SectionDef {
  key: string;
  group: "SEO" | "Landing" | "Pie y redes" | "Legal (solo propietario)";
  label: string;
  previewPath: string;
  isLegal?: boolean;
  bindingNote?: string;
}

const SECTIONS: SectionDef[] = [
  {
    key: "site.seo",
    group: "SEO",
    label: "SEO del sitio",
    previewPath: "/",
    bindingNote:
      "Valores por defecto para Google, WhatsApp y redes. Cada publicación o producto puede sobreescribirlos.",
  },
  { key: "landing.hero", group: "Landing", label: "Hero", previewPath: "/" },
  { key: "landing.section2", group: "Landing", label: "Sección 2", previewPath: "/" },
  {
    key: "landing.founder",
    group: "Landing",
    label: "Fundadora / historia",
    previewPath: "/",
    bindingNote: "Dato vinculante: mantiene el fallback actual hasta publicarse.",
  },
  { key: "landing.faqs", group: "Landing", label: "FAQs", previewPath: "/" },
  { key: "landing.cta", group: "Landing", label: "CTA final", previewPath: "/" },
  {
    key: "site.footer",
    group: "Pie y redes",
    label: "Footer y redes",
    previewPath: "/",
    bindingNote: "Handles y enlaces mantienen el fallback hasta publicarse.",
  },
  {
    key: "podcast.show",
    group: "Pie y redes",
    label: "Perfil del podcast",
    previewPath: "/comunidad",
    bindingNote: "Nombre, portada y enlaces del show (los episodios se crean en Publicaciones).",
  },
  {
    key: "legal.company",
    group: "Legal (solo propietario)",
    label: "Nombre legal (LLC)",
    previewPath: "/privacy",
    isLegal: true,
    bindingNote: "Solo propietario. Mantiene fallback hasta publicarse.",
  },
  {
    key: "legal.privacy",
    group: "Legal (solo propietario)",
    label: "Privacidad (/privacy)",
    previewPath: "/privacy",
    isLegal: true,
    bindingNote: "Solo propietario. Muestra etiqueta Borrador en la web hasta publicarse.",
  },
  {
    key: "legal.terminos",
    group: "Legal (solo propietario)",
    label: "Términos (/terminos)",
    previewPath: "/terminos",
    isLegal: true,
    bindingNote: "Solo propietario. Muestra etiqueta Borrador en la web hasta publicarse.",
  },
];

type JsonObj = Record<string, unknown>;

function asObj(raw: Json | null | undefined): JsonObj {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as JsonObj;
}

function asStr(obj: JsonObj, key: string): string {
  const v = obj[key];
  return typeof v === "string" ? v : "";
}

function asPairs(
  obj: JsonObj,
  key: string,
  k1: string,
  k2: string
): Array<{ a: string; b: string }> {
  const raw = obj[key];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is JsonObj => Boolean(x && typeof x === "object" && !Array.isArray(x)))
    .map((x) => ({ a: asStr(x, k1), b: asStr(x, k2) }));
}

export function SitePagesManager({
  initialRows,
  initialPodcastShow = null,
  initialSection,
  role,
  webBaseUrl,
}: {
  initialRows: SiteContentRow[];
  initialPodcastShow?: PodcastShowRow | null;
  initialSection?: string;
  role: AdminRole;
  webBaseUrl: string;
}) {
  const router = useRouter();
  const isOwner = role === "owner";
  const canEditGeneral = role === "owner" || role === "editor";

  const [rows, setRows] = useState<SiteContentRow[]>(initialRows);
  const [selectedKey, setSelectedKey] = useState<string>(initialSection ?? SECTIONS[0].key);
  const [locale, setLocale] = useState<"es" | "en">("es");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const section = SECTIONS.find((s) => s.key === selectedKey) ?? SECTIONS[0];
  const currentRow =
    rows.find((r) => r.key === selectedKey && r.locale === locale) ?? null;

  const canEditCurrent = section.isLegal ? isOwner : canEditGeneral;

  // Local editable draft object keyed by `${key}:${locale}`
  const [draftsById, setDraftsById] = useState<Record<string, JsonObj>>(() => {
    const map: Record<string, JsonObj> = {};
    for (const r of initialRows) {
      map[`${r.key}:${r.locale}`] = asObj(r.draft_value);
    }
    return map;
  });

  const docId = `${selectedKey}:${locale}`;
  const draft = draftsById[docId] ?? {};

  function setField(field: string, value: unknown) {
    setDraftsById((prev) => ({
      ...prev,
      [docId]: { ...(prev[docId] ?? {}), [field]: value },
    }));
  }

  async function saveDraft(): Promise<boolean> {
    if (!canEditCurrent) return false;
    if (selectedKey === "site.seo") {
      const desc = asStr(draft, "home_description");
      if (desc.length > 160) {
        setErrorMsg("La descripción para Google debe tener 160 caracteres o menos.");
        return false;
      }
    }
    setBusy(true);
    setErrorMsg(null);
    setToast(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("site_content")
      .upsert(
        {
          key: selectedKey,
          locale,
          draft_value: draft as unknown as NonNullable<Json>,
        },
        { onConflict: "key,locale" }
      )
      .select("*")
      .single();
    setBusy(false);
    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo guardar el borrador.");
      return false;
    }
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.key === data.key && r.locale === data.locale);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = data;
        return next;
      }
      return [...prev, data];
    });
    setToast("Borrador guardado.");
    router.refresh();
    return true;
  }

  async function publishSection() {
    if (!canEditCurrent) return;
    const saved = await saveDraft();
    if (!saved) return;
    setBusy(true);
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("publish_site_content", {
      p_key: selectedKey,
      p_locale: locale,
    });
    if (error) {
      setErrorMsg(error.message);
      setBusy(false);
      return;
    }
    const { data: fresh } = await supabase
      .from("site_content")
      .select("*")
      .eq("key", selectedKey)
      .eq("locale", locale)
      .maybeSingle();
    setBusy(false);
    if (fresh) {
      setRows((prev) =>
        prev.map((r) => (r.key === fresh.key && r.locale === fresh.locale ? fresh : r))
      );
    }
    setToast(`"${section.label}" (${locale.toUpperCase()}) publicado en el sitio.`);
    router.refresh();
  }

  async function discardDraft() {
    if (!canEditCurrent || !currentRow) return;
    setBusy(true);
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("discard_site_content_draft", {
      p_key: selectedKey,
      p_locale: locale,
    });
    if (error) {
      setErrorMsg(error.message);
      setBusy(false);
      return;
    }
    const { data: fresh } = await supabase
      .from("site_content")
      .select("*")
      .eq("key", selectedKey)
      .eq("locale", locale)
      .maybeSingle();
    setBusy(false);
    if (fresh) {
      setRows((prev) =>
        prev.map((r) => (r.key === fresh.key && r.locale === fresh.locale ? fresh : r))
      );
      setDraftsById((prev) => ({ ...prev, [docId]: asObj(fresh.draft_value) }));
    }
    setToast("Borrador descartado.");
    router.refresh();
  }

  const isPublished = Boolean(currentRow?.published_value);
  const hasUnpublished = currentRow ? currentRow.has_unpublished_changes : true;
  const previewUrl = `${webBaseUrl.replace(/\/+$/, "")}${section.previewPath}?preview=1`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Páginas del sitio</h1>
          <p className="text-sm text-fg-muted">
            Edita borradores en bloques estructurados. La web solo muestra lo publicado y usa el
            texto actual como fallback.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
          {(["es", "en"] as const).map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => setLocale(loc)}
              className={`min-h-[34px] rounded px-3 uppercase ${
                locale === loc ? "bg-bg font-medium text-fg shadow-sm" : "text-fg-muted"
              }`}
            >
              {loc}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        {/* Section nav */}
        <aside className="space-y-4 rounded-lg border border-border bg-bg p-3">
          {(["SEO", "Landing", "Pie y redes", "Legal (solo propietario)"] as const).map((grp) => (
            <div key={grp} className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                {grp}
              </p>
              {SECTIONS.filter((s) => s.group === grp).map((s) => {
                const r = rows.find((x) => x.key === s.key && x.locale === locale);
                const active = s.key === selectedKey;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(s.key);
                      setToast(null);
                      setErrorMsg(null);
                    }}
                    className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-md px-2.5 text-left text-xs transition ${
                      active
                        ? "bg-accent/15 font-medium text-fg"
                        : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {s.isLegal && <Lock className="h-3 w-3 shrink-0" />}
                      <span className="truncate">{s.label}</span>
                    </span>
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        r?.published_value && !r.has_unpublished_changes
                          ? "bg-emerald-500"
                          : r?.published_value
                            ? "bg-amber-500"
                            : "bg-border"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Active editor */}
        {selectedKey === "podcast.show" ? (
          <div className="rounded-lg border border-border bg-bg p-4">
            <PodcastManager
              initialShow={initialPodcastShow}
              role={role}
              webBaseUrl={webBaseUrl}
              showEpisodes={false}
            />
          </div>
        ) : (
        <div className="space-y-4 rounded-lg border border-border bg-bg p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-fg">
                  {section.label}{" "}
                  <span className="font-mono text-xs font-normal text-fg-muted">
                    ({locale.toUpperCase()})
                  </span>
                </h2>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                    isPublished && !hasUnpublished
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {isPublished && !hasUnpublished
                    ? "Publicado"
                    : isPublished
                      ? "Cambios sin publicar"
                      : "Borrador"}
                </span>
              </div>
              {section.bindingNote && (
                <p className="mt-1 text-xs text-fg-muted">{section.bindingNote}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border px-3 text-xs text-fg hover:bg-bg-subtle"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Vista previa</span>
              </button>
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
              >
                <span>Ver en sitio</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="inline-flex min-h-[38px] items-center rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg"
              >
                Historial
              </button>
            </div>
          </div>

          {!canEditCurrent && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              Solo el propietario (owner) puede editar o publicar páginas legales.
            </div>
          )}

          {toast && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {toast}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {/* Structured fields by key */}
          {selectedKey === "site.seo" && (
            <SiteSeoEditor
              locale={locale}
              draft={draft}
              disabled={!canEditCurrent}
              webBaseUrl={webBaseUrl}
              onChange={setField}
            />
          )}

          {selectedKey === "landing.hero" && (
            <div className="space-y-3">
              <FieldInput
                label="Eyebrow"
                disabled={!canEditCurrent}
                value={asStr(draft, "eyebrow")}
                onChange={(v) => setField("eyebrow", v)}
              />
              <FieldInput
                label="Titular principal"
                disabled={!canEditCurrent}
                value={asStr(draft, "title")}
                onChange={(v) => setField("title", v)}
              />
              <FieldTextarea
                label="Subtítulo"
                disabled={!canEditCurrent}
                value={asStr(draft, "subtitle")}
                onChange={(v) => setField("subtitle", v)}
              />
              <FieldInput
                label="Texto del botón (CTA)"
                disabled={!canEditCurrent}
                value={asStr(draft, "cta_label")}
                onChange={(v) => setField("cta_label", v)}
              />
            </div>
          )}

          {selectedKey === "landing.section2" && (
            <div className="space-y-3">
              <FieldInput
                label="Título"
                disabled={!canEditCurrent}
                value={asStr(draft, "heading")}
                onChange={(v) => setField("heading", v)}
              />
              <FieldTextarea
                label="Cuerpo"
                disabled={!canEditCurrent}
                value={asStr(draft, "body")}
                onChange={(v) => setField("body", v)}
              />
            </div>
          )}

          {selectedKey === "landing.founder" && (
            <div className="space-y-3">
              <div className="grid gap-3 md:grid-cols-2">
                <FieldInput
                  label="Nombre"
                  disabled={!canEditCurrent}
                  value={asStr(draft, "name")}
                  onChange={(v) => setField("name", v)}
                />
                <FieldInput
                  label="Rol / subtítulo"
                  disabled={!canEditCurrent}
                  value={asStr(draft, "role")}
                  onChange={(v) => setField("role", v)}
                />
              </div>
              <FieldTextarea
                label="Cita destacada"
                disabled={!canEditCurrent}
                value={asStr(draft, "quote")}
                onChange={(v) => setField("quote", v)}
              />
              <FieldTextarea
                label="Historia"
                rows={4}
                disabled={!canEditCurrent}
                value={asStr(draft, "story")}
                onChange={(v) => setField("story", v)}
              />
            </div>
          )}

          {selectedKey === "landing.faqs" && (
            <PairListEditor
              disabled={!canEditCurrent}
              items={asPairs(draft, "items", "q", "a")}
              labelA="Pregunta"
              labelB="Respuesta"
              addLabel="Agregar pregunta"
              onChange={(items) =>
                setField(
                  "items",
                  items.map((x) => ({ q: x.a, a: x.b }))
                )
              }
            />
          )}

          {selectedKey === "landing.cta" && (
            <div className="space-y-3">
              <FieldInput
                label="Título"
                disabled={!canEditCurrent}
                value={asStr(draft, "heading")}
                onChange={(v) => setField("heading", v)}
              />
              <FieldTextarea
                label="Texto"
                disabled={!canEditCurrent}
                value={asStr(draft, "body")}
                onChange={(v) => setField("body", v)}
              />
              <FieldInput
                label="Botón"
                disabled={!canEditCurrent}
                value={asStr(draft, "button_label")}
                onChange={(v) => setField("button_label", v)}
              />
            </div>
          )}

          {selectedKey === "site.footer" && (
            <div className="grid gap-3 md:grid-cols-2">
              <FieldInput
                label="Frase de cierre"
                disabled={!canEditCurrent}
                value={asStr(draft, "tagline")}
                onChange={(v) => setField("tagline", v)}
              />
              <FieldInput
                label="Correo de contacto"
                disabled={!canEditCurrent}
                value={asStr(draft, "contact_email")}
                onChange={(v) => setField("contact_email", v)}
              />
              <FieldInput
                label="Instagram URL"
                disabled={!canEditCurrent}
                value={asStr(draft, "instagram_url")}
                onChange={(v) => setField("instagram_url", v)}
              />
              <FieldInput
                label="YouTube URL"
                disabled={!canEditCurrent}
                value={asStr(draft, "youtube_url")}
                onChange={(v) => setField("youtube_url", v)}
              />
              <FieldInput
                label="TikTok URL"
                disabled={!canEditCurrent}
                value={asStr(draft, "tiktok_url")}
                onChange={(v) => setField("tiktok_url", v)}
              />
            </div>
          )}

          {selectedKey === "legal.company" && (
            <div className="grid gap-3 md:grid-cols-2">
              <FieldInput
                label="Razón social (LLC)"
                disabled={!canEditCurrent}
                value={asStr(draft, "llc_name")}
                onChange={(v) => setField("llc_name", v)}
              />
              <FieldInput
                label="Jurisdicción"
                disabled={!canEditCurrent}
                value={asStr(draft, "jurisdiction")}
                onChange={(v) => setField("jurisdiction", v)}
              />
              <FieldInput
                label="Correo legal / privacidad"
                disabled={!canEditCurrent}
                value={asStr(draft, "contact_email")}
                onChange={(v) => setField("contact_email", v)}
              />
            </div>
          )}

          {(selectedKey === "legal.privacy" || selectedKey === "legal.terminos") && (
            <div className="space-y-4">
              <FieldTextarea
                label="Introducción"
                rows={3}
                disabled={!canEditCurrent}
                value={asStr(draft, "intro")}
                onChange={(v) => setField("intro", v)}
              />
              <PairListEditor
                disabled={!canEditCurrent}
                items={asPairs(draft, "sections", "title", "body")}
                labelA="Título de sección"
                labelB="Contenido (texto plano)"
                addLabel="Agregar sección"
                onChange={(items) =>
                  setField(
                    "sections",
                    items.map((x) => ({ title: x.a, body: x.b }))
                  )
                }
              />
            </div>
          )}

          {canEditCurrent && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveDraft()}
                className="min-h-[40px] rounded-md border border-border bg-bg-subtle px-4 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
              >
                Guardar borrador
              </button>
              {hasUnpublished && isPublished && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void discardDraft()}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-border px-3 text-xs text-fg-muted hover:text-fg disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Descartar</span>
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void publishSection()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Publicar</span>
              </button>
            </div>
          )}

          {historyOpen && <AuditHistoryTab tableName="site_content" rowId={docId} />}
        </div>
        )}
      </div>

      <AdminPreviewModal
        open={previewOpen}
        title={`${section.label} (${locale.toUpperCase()})`}
        liveUrl={isPublished ? `${webBaseUrl.replace(/\/+$/, "")}${section.previewPath}` : null}
        onClose={() => setPreviewOpen(false)}
      >
        <div className="bg-[#161A31] px-6 py-10 text-[#F6F1E9]">
          {(!isPublished || hasUnpublished) && (
            <span className="inline-block rounded-full bg-[#B8893E]/25 px-3 py-1 text-[11px] text-[#e9cd92]">
              Borrador (vista previa)
            </span>
          )}
          <p className="mt-3 text-[11px] uppercase tracking-[0.22em] text-[#C9CFD6]">
            {section.label}
          </p>
          <h2 className="mt-2 font-serif text-3xl leading-[1.08]">
            {asStr(draft, "home_title") ||
              asStr(draft, "title") ||
              asStr(draft, "heading") ||
              asStr(draft, "name") ||
              asStr(draft, "llc_name") ||
              section.label}
          </h2>
          {(asStr(draft, "home_description") ||
            asStr(draft, "subtitle") ||
            asStr(draft, "intro") ||
            asStr(draft, "tagline")) && (
            <p className="mt-3 max-w-[54ch] text-sm leading-relaxed text-[#C9CFD6]">
              {asStr(draft, "home_description") ||
                asStr(draft, "subtitle") ||
                asStr(draft, "intro") ||
                asStr(draft, "tagline")}
            </p>
          )}
        </div>

        <div className="space-y-4 px-6 py-8">
          {Object.keys(draft).length === 0 ? (
            <p className="text-xs text-[#5A6B7E]">
              Aún no has escrito contenido en este borrador. La web mostrará el texto actual como
              respaldo hasta que publiques.
            </p>
          ) : (
            Object.entries(draft).map(([k, v]) => {
              if (Array.isArray(v)) {
                return (
                  <div key={k} className="space-y-3">
                    {v.map((item, i) => {
                      const o =
                        item && typeof item === "object"
                          ? (item as Record<string, unknown>)
                          : null;
                      const heading = o ? String(o.q ?? o.title ?? "") : String(item ?? "");
                      const body = o ? String(o.a ?? o.body ?? "") : "";
                      return (
                        <div
                          key={i}
                          className="rounded-xl border border-[#E6E0D6] bg-white/80 p-4"
                        >
                          {heading && (
                            <p className="font-serif text-lg text-[#1F2340]">{heading}</p>
                          )}
                          {body && (
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#5A6B7E]">
                              {body}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              }
              if (
                typeof v === "string" &&
                v.trim() &&
                !["title", "heading", "name", "llc_name", "subtitle", "intro", "tagline"].includes(
                  k
                )
              ) {
                return (
                  <p
                    key={k}
                    className="whitespace-pre-line text-sm leading-relaxed text-[#2B3050]"
                  >
                    {v}
                  </p>
                );
              }
              return null;
            })
          )}
        </div>
      </AdminPreviewModal>
    </div>
  );
}

function FieldInput({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs text-fg-muted">{label}</label>
      <input
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg disabled:opacity-60 md:text-sm"
      />
    </div>
  );
}

function FieldTextarea({
  label,
  value,
  onChange,
  rows = 3,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs text-fg-muted">{label}</label>
      <textarea
        disabled={disabled}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-border bg-bg px-3 py-2 text-base text-fg disabled:opacity-60 md:text-sm"
      />
    </div>
  );
}

function PairListEditor({
  items,
  labelA,
  labelB,
  addLabel,
  disabled,
  onChange,
}: {
  items: Array<{ a: string; b: string }>;
  labelA: string;
  labelB: string;
  addLabel: string;
  disabled?: boolean;
  onChange: (items: Array<{ a: string; b: string }>) => void;
}) {
  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="space-y-2 rounded-md border border-border bg-bg-subtle/40 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-fg-muted">#{idx + 1}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-fg-muted hover:text-red-500"
                aria-label="Eliminar bloque"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <FieldInput
            label={labelA}
            disabled={disabled}
            value={item.a}
            onChange={(v) => {
              const next = [...items];
              next[idx] = { ...next[idx], a: v };
              onChange(next);
            }}
          />
          <FieldTextarea
            label={labelB}
            disabled={disabled}
            value={item.b}
            onChange={(v) => {
              const next = [...items];
              next[idx] = { ...next[idx], b: v };
              onChange(next);
            }}
          />
        </div>
      ))}
      {!disabled && (
        <button
          type="button"
          onClick={() => onChange([...items, { a: "", b: "" }])}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-border px-3 text-xs text-fg hover:border-accent"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{addLabel}</span>
        </button>
      )}
    </div>
  );
}
