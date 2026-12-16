"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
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
  postCountByPillar = {},
  role,
}: {
  initialPillars: PillarRow[];
  initialTags: TagRow[];
  postCountByPillar?: Record<string, number>;
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [pillars, setPillars] = useState<PillarRow[]>(initialPillars);
  const [tags, setTags] = useState<TagRow[]>(initialTags);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New topic (Spanish-first, 2 fields)
  const [newTopicOpen, setNewTopicOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [savingNew, setSavingNew] = useState(false);

  // Inline edit state for a single topic card
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editNameEs, setEditNameEs] = useState("");
  const [editDescEs, setEditDescEs] = useState("");
  const [editNameEn, setEditNameEn] = useState("");
  const [showEditEn, setShowEditEn] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Quick 1-field tag input per pillar
  const [newTagByPillar, setNewTagByPillar] = useState<Record<string, string>>({});

  // Confirm delete (owner-only)
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "pillar"; slug: string; label: string }
    | { kind: "tag"; slug: string; label: string }
    | null
  >(null);

  function startEdit(p: PillarRow) {
    setEditingSlug(p.slug);
    setEditNameEs(p.title_es || p.title);
    setEditDescEs(p.description_es || "");
    setEditNameEn(p.title);
    setShowEditEn(false);
  }

  async function handleCreatePillar(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !newName.trim()) return;
    setSavingNew(true);
    setErrorMsg(null);
    const cleanName = newName.trim();
    const slug = slugify(cleanName) || `tema-${Date.now()}`;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("pillars")
      .insert({
        slug,
        title: cleanName,
        title_es: cleanName,
        description_es: newDesc.trim() || null,
        sort: pillars.length + 1,
      })
      .select("*")
      .single();

    setSavingNew(false);
    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo crear el tema.");
      return;
    }
    setPillars((prev) => [...prev, data]);
    setNewName("");
    setNewDesc("");
    setNewTopicOpen(false);
    setStatusMsg(`Tema "${cleanName}" creado.`);
    router.refresh();
  }

  async function handleSaveEdit(slug: string) {
    if (!canEdit || !editNameEs.trim()) return;
    setSavingEdit(true);
    setErrorMsg(null);
    const cleanEs = editNameEs.trim();
    const cleanEn = showEditEn && editNameEn.trim() ? editNameEn.trim() : cleanEs;
    const patch = {
      title_es: cleanEs,
      title: cleanEn,
      description_es: editDescEs.trim() || null,
    };
    const supabase = createClient();
    const { error } = await supabase.from("pillars").update(patch).eq("slug", slug);
    setSavingEdit(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPillars((prev) => prev.map((p) => (p.slug === slug ? { ...p, ...patch } : p)));
    setEditingSlug(null);
    setStatusMsg("Tema actualizado.");
    router.refresh();
  }

  async function handleMovePillar(index: number, dir: -1 | 1) {
    if (!canEdit) return;
    const target = index + dir;
    if (target < 0 || target >= pillars.length) return;
    const reordered = [...pillars];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const withSort = reordered.map((p, i) => ({ ...p, sort: i + 1 }));
    setPillars(withSort);

    const supabase = createClient();
    await Promise.all([
      supabase.from("pillars").update({ sort: withSort[index].sort }).eq("slug", withSort[index].slug),
      supabase
        .from("pillars")
        .update({ sort: withSort[target].sort })
        .eq("slug", withSort[target].slug),
    ]);
    router.refresh();
  }

  async function handleCreateTag(pillarSlug: string) {
    if (!canEdit) return;
    const clean = (newTagByPillar[pillarSlug] ?? "").trim();
    if (!clean) return;
    const slug = slugify(clean) || `tag-${Date.now()}`;

    setErrorMsg(null);
    const supabase = createClient();
    const pillarTags = tags.filter((t) => t.pillar === pillarSlug);
    const { data, error } = await supabase
      .from("trigger_tags")
      .insert({
        slug,
        label: clean,
        label_es: clean,
        pillar: pillarSlug,
        sort: pillarTags.length + 1,
        active: true,
      })
      .select("*")
      .single();

    if (error || !data) {
      setErrorMsg(error?.message ?? "No se pudo agregar la etiqueta.");
      return;
    }
    setTags((prev) => [...prev, data]);
    setNewTagByPillar((prev) => ({ ...prev, [pillarSlug]: "" }));
    setStatusMsg(`Etiqueta "${clean}" agregada.`);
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
        setDeleteTarget(null);
        return;
      }
      setPillars((prev) => prev.filter((p) => p.slug !== deleteTarget.slug));
      setStatusMsg(`Tema "${deleteTarget.label}" eliminado.`);
    } else {
      const { error } = await supabase
        .from("trigger_tags")
        .delete()
        .eq("slug", deleteTarget.slug);
      if (error) {
        setErrorMsg(error.message);
        setDeleteTarget(null);
        return;
      }
      setTags((prev) => prev.filter((t) => t.slug !== deleteTarget.slug));
      setStatusMsg(`Etiqueta "${deleteTarget.label}" eliminada.`);
    }
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Temas</h1>
          <p className="text-sm text-fg-muted">
            Organizan tus publicaciones y las etiquetas del diario. Así se ven en Galene.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setNewTopicOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo tema</span>
          </button>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* New Topic Inline Galene Card */}
      {newTopicOpen && canEdit && (
        <form
          onSubmit={(e) => void handleCreatePillar(e)}
          className="space-y-3 rounded-2xl border border-[#B8893E]/50 bg-[#FBF8F3] p-5 text-[#1F2340] shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFE7D9] px-3 py-1 text-xs font-medium text-[#6B5430]">
              <Sparkles className="h-3 w-3 text-[#B8893E]" />
              <span>{newName.trim() || "Vista previa del tema"}</span>
            </span>
            <button
              type="button"
              onClick={() => setNewTopicOpen(false)}
              className="text-xs text-[#5A6B7E] hover:text-[#1F2340]"
            >
              Cancelar
            </button>
          </div>

          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={80}
            placeholder="Nombre del tema (ej. Ambiente, Rutinas, Estrés…)"
            className="w-full rounded-lg border border-[#E6D9C2] bg-white px-3.5 py-2.5 font-serif text-lg text-[#1F2340] placeholder:font-sans placeholder:text-sm placeholder:text-[#8E96A4] focus:border-[#B8893E] focus:outline-none"
          />

          <textarea
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            maxLength={300}
            placeholder="Una frase corta explicando qué encontrarán aquí (opcional)…"
            className="w-full rounded-lg border border-[#E6D9C2] bg-white px-3.5 py-2 text-sm text-[#2B3050] placeholder:text-[#8E96A4] focus:border-[#B8893E] focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingNew || !newName.trim()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1F2340] px-4 text-xs font-medium text-[#FBF8F3] hover:opacity-90 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{savingNew ? "Creando…" : "Crear tema"}</span>
            </button>
          </div>
        </form>
      )}

      {/* GALENE EDITORIAL TOPIC CARDS */}
      {pillars.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg px-4 py-12 text-center text-xs text-fg-muted">
          Aún no hay temas creados.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {pillars.map((p, idx) => {
            const pillarTags = tags.filter((t) => t.pillar === p.slug);
            const postCount = postCountByPillar[p.slug] ?? 0;
            const displayName = p.title_es || p.title;
            const isEditing = editingSlug === p.slug;

            return (
              <div
                key={p.slug}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340] shadow-xs transition hover:border-[#B8893E]/70"
              >
                <div className="space-y-3">
                  {/* Top pill preview + controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#EFE7D9] px-3 py-1 text-xs font-medium text-[#6B5430]">
                        {displayName}
                      </span>
                      <span className="text-[11px] text-[#5A6B7E]">
                        {postCount === 1 ? "1 publicación" : `${postCount} publicaciones`}
                      </span>
                    </div>

                    {canEdit && !isEditing && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMovePillar(idx, -1)}
                          aria-label="Mover arriba"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === pillars.length - 1}
                          onClick={() => void handleMovePillar(idx, 1)}
                          aria-label="Mover abajo"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          aria-label="Editar tema"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-[#1F2340]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({ kind: "pillar", slug: p.slug, label: displayName })
                            }
                            aria-label="Eliminar tema"
                            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Title & Description (View OR Inline Edit) */}
                  {isEditing ? (
                    <div className="space-y-2.5 rounded-xl border border-[#E6D9C2] bg-white p-3.5">
                      <input
                        value={editNameEs}
                        onChange={(e) => setEditNameEs(e.target.value)}
                        maxLength={80}
                        placeholder="Nombre del tema"
                        className="w-full rounded-md border border-[#E6E0D6] bg-[#FBF8F3] px-3 py-1.5 font-serif text-lg text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={editDescEs}
                        onChange={(e) => setEditDescEs(e.target.value)}
                        maxLength={300}
                        placeholder="Descripción corta (opcional)…"
                        className="w-full rounded-md border border-[#E6E0D6] bg-[#FBF8F3] px-3 py-1.5 text-xs text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                      />

                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => setShowEditEn((v) => !v)}
                          className="text-[11px] font-medium text-[#6B5430] hover:underline"
                        >
                          {showEditEn ? "Ocultar nombre en inglés" : "Personalizar nombre en inglés"}
                        </button>
                        {showEditEn && (
                          <input
                            value={editNameEn}
                            onChange={(e) => setEditNameEn(e.target.value)}
                            maxLength={80}
                            placeholder="Title (EN)"
                            className="h-8 w-full rounded-md border border-[#E6E0D6] bg-[#FBF8F3] px-2.5 text-xs text-[#1F2340]"
                          />
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingSlug(null)}
                          className="min-h-[32px] rounded-md border border-[#E6E0D6] px-3 text-xs text-[#5A6B7E]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit || !editNameEs.trim()}
                          onClick={() => void handleSaveEdit(p.slug)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-md bg-[#1F2340] px-3 text-xs font-medium text-[#FBF8F3] disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" />
                          <span>Guardar</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h2 className="font-serif text-2xl leading-snug text-[#1F2340]">
                        {displayName}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#5A6B7E]">
                        {p.description_es || "Sin descripción aún — haz clic en el lápiz para agregar una."}
                      </p>
                    </div>
                  )}
                </div>

                {/* Etiquetas del diario (Galene pill cloud + 1-field quick add) */}
                <div className="space-y-2.5 border-t border-[#E6D9C2]/80 pt-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#5A6B7E]">
                    <span className="font-medium text-[#6B5430]">
                      Etiquetas del diario ({pillarTags.filter((t) => t.active).length})
                    </span>
                    {canEdit && (
                      <span className="text-[10px]">Clic en una etiqueta para pausar/activar</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {pillarTags.length === 0 ? (
                      <span className="text-[11px] italic text-[#8E96A4]">
                        Sin etiquetas todavía
                      </span>
                    ) : (
                      pillarTags.map((tag) => {
                        const label = tag.label_es || tag.label;
                        return (
                          <span
                            key={tag.slug}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition ${
                              tag.active
                                ? "border-[#D8CBB8] bg-white text-[#1F2340]"
                                : "border-dashed border-[#D8CBB8] bg-transparent text-[#8E96A4] line-through"
                            }`}
                          >
                            <button
                              type="button"
                              disabled={!canEdit}
                              onClick={() => void handleToggleTag(tag)}
                              title={tag.active ? "Pausar etiqueta" : "Activar etiqueta"}
                              className="inline-flex items-center gap-1.5 focus:outline-none"
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  tag.active ? "bg-emerald-500" : "bg-[#C5BEB2]"
                                }`}
                              />
                              <span>{label}</span>
                            </button>
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({ kind: "tag", slug: tag.slug, label })
                                }
                                aria-label={`Eliminar ${label}`}
                                className="ml-0.5 text-[#8E96A4] hover:text-red-600"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>

                  {canEdit && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleCreateTag(p.slug);
                      }}
                      className="flex items-center gap-1.5 pt-1"
                    >
                      <input
                        value={newTagByPillar[p.slug] ?? ""}
                        onChange={(e) =>
                          setNewTagByPillar((prev) => ({ ...prev, [p.slug]: e.target.value }))
                        }
                        maxLength={60}
                        placeholder="+ Nueva etiqueta (ej. Cafeína tarde)…"
                        className="h-9 flex-1 rounded-full border border-[#E6D9C2] bg-white px-3.5 text-xs text-[#1F2340] placeholder:text-[#8E96A4] focus:border-[#B8893E] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!(newTagByPillar[p.slug] ?? "").trim()}
                        className="inline-flex h-9 items-center gap-1 rounded-full border border-[#D8CBB8] bg-[#EFE7D9] px-3 text-xs font-medium text-[#6B5430] hover:border-[#B8893E] disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Agregar</span>
                      </button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? `¿Eliminar ${deleteTarget.kind === "pillar" ? "el tema" : "la etiqueta"} "${deleteTarget.label}"?`
            : ""
        }
        description="Esta acción es solo para propietarios y no se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
