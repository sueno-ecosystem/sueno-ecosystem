"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { slugify } from "@/lib/format";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type TagRow = Database["public"]["Tables"]["trigger_tags"]["Row"];

export function TopicsManager({
  initialPillars,
  initialTags,
  role,
}: {
  initialPillars: PillarRow[];
  initialTags: TagRow[];
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [pillars, setPillars] = useState<PillarRow[]>(initialPillars);
  const [tags, setTags] = useState<TagRow[]>(initialTags);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(initialPillars.map((p) => [p.slug, true]))
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New topic (pillar)
  const [newTopicOpen, setNewTopicOpen] = useState(false);
  const [topicTitle, setTopicTitle] = useState("");
  const [topicTitleEs, setTopicTitleEs] = useState("");
  const [topicDescEs, setTopicDescEs] = useState("");

  // New tag per pillar
  const [newTagLabelByPillar, setNewTagLabelByPillar] = useState<Record<string, string>>({});
  const [newTagLabelEsByPillar, setNewTagLabelEsByPillar] = useState<Record<string, string>>({});

  // Confirm delete (owner-only)
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: "pillar"; slug: string; label: string } | { kind: "tag"; slug: string; label: string } | null
  >(null);

  async function handleCreatePillar(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !topicTitle.trim()) return;
    setErrorMsg(null);
    const slug = slugify(topicTitle) || `tema-${Date.now()}`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("pillars")
      .insert({
        slug,
        title: topicTitle.trim(),
        title_es: topicTitleEs.trim() || null,
        description_es: topicDescEs.trim() || null,
        sort: pillars.length + 1,
      })
      .select("*")
      .single();

    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo crear el tema.");
      return;
    }
    setPillars((prev) => [...prev, data]);
    setExpanded((prev) => ({ ...prev, [data.slug]: true }));
    setTopicTitle("");
    setTopicTitleEs("");
    setTopicDescEs("");
    setNewTopicOpen(false);
    setStatusMsg(`Tema "${data.title_es || data.title}" creado.`);
    router.refresh();
  }

  async function handleUpdatePillar(
    slug: string,
    patch: Partial<Pick<PillarRow, "title" | "title_es" | "description_es" | "sort">>
  ) {
    if (!canEdit) return;
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase.from("pillars").update(patch).eq("slug", slug);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPillars((prev) => prev.map((p) => (p.slug === slug ? { ...p, ...patch } : p)));
    setStatusMsg("Tema actualizado.");
    router.refresh();
  }

  async function handleCreateTag(pillarSlug: string) {
    if (!canEdit) return;
    const label = (newTagLabelByPillar[pillarSlug] ?? "").trim();
    const labelEs = (newTagLabelEsByPillar[pillarSlug] ?? "").trim();
    if (!label && !labelEs) return;
    const baseLabel = label || labelEs;
    const slug = slugify(baseLabel) || `tag-${Date.now()}`;

    setErrorMsg(null);
    const supabase = createClient();
    const pillarTags = tags.filter((t) => t.pillar === pillarSlug);
    const { data, error } = await supabase
      .from("trigger_tags")
      .insert({
        slug,
        label: baseLabel,
        label_es: labelEs || null,
        pillar: pillarSlug,
        sort: pillarTags.length + 1,
        active: true,
      })
      .select("*")
      .single();

    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo crear la etiqueta.");
      return;
    }
    setTags((prev) => [...prev, data]);
    setNewTagLabelByPillar((prev) => ({ ...prev, [pillarSlug]: "" }));
    setNewTagLabelEsByPillar((prev) => ({ ...prev, [pillarSlug]: "" }));
    setStatusMsg(`Etiqueta "${data.label_es || data.label}" agregada.`);
    router.refresh();
  }

  async function handleToggleTag(tag: TagRow) {
    if (!canEdit) return;
    const nextActive = !tag.active;
    const supabase = createClient();
    const { error } = await supabase
      .from("trigger_tags")
      .update({ active: nextActive })
      .eq("slug", tag.slug);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setTags((prev) =>
      prev.map((t) => (t.slug === tag.slug ? { ...t, active: nextActive } : t))
    );
    router.refresh();
  }

  async function confirmDelete() {
    if (!isOwner || !deleteTarget) return;
    setErrorMsg(null);
    const supabase = createClient();
    if (deleteTarget.kind === "pillar") {
      const { error } = await supabase.from("pillars").delete().eq("slug", deleteTarget.slug);
      if (error) {
        setErrorMsg(error.message);
      } else {
        setPillars((prev) => prev.filter((p) => p.slug !== deleteTarget.slug));
        setStatusMsg(`Tema "${deleteTarget.label}" eliminado.`);
      }
    } else {
      const { error } = await supabase.from("trigger_tags").delete().eq("slug", deleteTarget.slug);
      if (error) {
        setErrorMsg(error.message);
      } else {
        setTags((prev) => prev.filter((t) => t.slug !== deleteTarget.slug));
        setStatusMsg(`Etiqueta "${deleteTarget.label}" eliminada.`);
      }
    }
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Temas y etiquetas</h1>
          <p className="text-sm text-fg-muted">
            Pilares de contenido con sus etiquetas asociadas en una sola pantalla.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setNewTopicOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo tema</span>
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {newTopicOpen && canEdit && (
        <form
          onSubmit={(e) => void handleCreatePillar(e)}
          className="space-y-3 rounded-lg border border-border bg-bg p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Nuevo tema (pilar)
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Título (EN / clave)</label>
              <input
                required
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Mind"
                className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-muted">Título en español</label>
              <input
                value={topicTitleEs}
                onChange={(e) => setTopicTitleEs(e.target.value)}
                placeholder="Mente"
                className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-fg-muted">Descripción (ES)</label>
            <input
              value={topicDescEs}
              onChange={(e) => setTopicDescEs(e.target.value)}
              placeholder="Breve descripción del tema…"
              className="min-h-[44px] w-full rounded-md border border-border bg-bg px-3 text-base text-fg md:text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="min-h-[40px] rounded-md bg-accent px-4 text-xs font-medium text-accent-fg"
            >
              Crear tema
            </button>
            <button
              type="button"
              onClick={() => setNewTopicOpen(false)}
              className="min-h-[40px] rounded-md border border-border px-3 text-xs text-fg-muted"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {pillars.map((pillar) => {
          const pillarTags = tags.filter((t) => t.pillar === pillar.slug);
          const isOpen = expanded[pillar.slug] ?? true;

          return (
            <section
              key={pillar.slug}
              className="rounded-lg border border-border bg-bg"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [pillar.slug]: !isOpen }))
                  }
                  className="flex min-h-[36px] items-center gap-2 text-left"
                >
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-fg-muted" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-fg-muted" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-fg">
                      {pillar.title_es || pillar.title}
                      {pillar.title_es && (
                        <span className="ml-2 text-xs font-normal text-fg-muted">
                          ({pillar.title})
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-[11px] text-fg-muted">
                      /{pillar.slug} · {pillarTags.length} etiqueta
                      {pillarTags.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </button>

                {isOwner && (
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        kind: "pillar",
                        slug: pillar.slug,
                        label: pillar.title_es || pillar.title,
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-border px-2.5 text-xs text-fg-muted hover:border-red-500/40 hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Eliminar</span>
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-border px-4 py-3">
                  {canEdit && (
                    <div className="grid gap-2 md:grid-cols-3">
                      <input
                        defaultValue={pillar.title_es ?? ""}
                        placeholder="Nombre en español"
                        onBlur={(e) => {
                          const v = e.target.value.trim() || null;
                          if (v !== pillar.title_es) {
                            void handleUpdatePillar(pillar.slug, { title_es: v });
                          }
                        }}
                        className="min-h-[40px] rounded-md border border-border bg-bg-subtle px-3 text-base text-fg md:text-xs"
                      />
                      <input
                        defaultValue={pillar.description_es ?? ""}
                        placeholder="Descripción en español"
                        onBlur={(e) => {
                          const v = e.target.value.trim() || null;
                          if (v !== pillar.description_es) {
                            void handleUpdatePillar(pillar.slug, { description_es: v });
                          }
                        }}
                        className="min-h-[40px] rounded-md border border-border bg-bg-subtle px-3 text-base text-fg md:col-span-2 md:text-xs"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {pillarTags.length === 0 ? (
                      <p className="text-xs text-fg-muted">Sin etiquetas todavía.</p>
                    ) : (
                      pillarTags.map((tag) => (
                        <div
                          key={tag.slug}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                            tag.active
                              ? "border-border bg-bg-subtle text-fg"
                              : "border-border/60 bg-bg text-fg-muted line-through opacity-60"
                          }`}
                        >
                          <span>{tag.label_es || tag.label}</span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void handleToggleTag(tag)}
                              className="ml-1 text-[10px] text-fg-muted hover:text-fg"
                              title={tag.active ? "Desactivar" : "Activar"}
                            >
                              {tag.active ? "·" : "+"}
                            </button>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "tag",
                                  slug: tag.slug,
                                  label: tag.label_es || tag.label,
                                })
                              }
                              className="text-fg-muted hover:text-red-500"
                              aria-label={`Eliminar ${tag.label_es || tag.label}`}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {canEdit && (
                    <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                      <input
                        value={newTagLabelEsByPillar[pillar.slug] ?? ""}
                        onChange={(e) =>
                          setNewTagLabelEsByPillar((prev) => ({
                            ...prev,
                            [pillar.slug]: e.target.value,
                          }))
                        }
                        placeholder="Nueva etiqueta (ES)"
                        className="min-h-[40px] flex-1 rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
                      />
                      <input
                        value={newTagLabelByPillar[pillar.slug] ?? ""}
                        onChange={(e) =>
                          setNewTagLabelByPillar((prev) => ({
                            ...prev,
                            [pillar.slug]: e.target.value,
                          }))
                        }
                        placeholder="Etiqueta (EN, opcional)"
                        className="min-h-[40px] flex-1 rounded-md border border-border bg-bg px-3 text-base text-fg md:text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCreateTag(pillar.slug)}
                        className="min-h-[40px] shrink-0 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent"
                      >
                        + Agregar etiqueta
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === "pillar"
            ? `¿Eliminar tema "${deleteTarget.label}"?`
            : `¿Eliminar etiqueta "${deleteTarget?.label ?? ""}"?`
        }
        description="Esta acción es solo para propietarios y se registra en el historial de auditoría."
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
