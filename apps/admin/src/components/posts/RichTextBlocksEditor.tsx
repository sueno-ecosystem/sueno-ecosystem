"use client";

import { useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Columns2,
  GripVertical,
  ImageIcon,
  Plus,
  Trash2,
} from "lucide-react";
import { publicMediaUrl } from "@/lib/format";
import { MediaUploadField } from "@/components/MediaUploadField";

export type ColumnLayout = "50-50" | "60-40" | "40-60" | "3-col";

export type LeafRichTextBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; items: string[] }
  | { type: "link"; label: string; href: string }
  | { type: "image"; key: string; alt?: string; caption?: string };

export type ColumnsRichTextBlock = {
  type: "columns";
  layout: ColumnLayout;
  columns: LeafRichTextBlock[][];
};

export type RichTextBlock = LeafRichTextBlock | ColumnsRichTextBlock;

const VALID_LAYOUTS = new Set<ColumnLayout>(["50-50", "60-40", "40-60", "3-col"]);

function parseLeafBlock(item: unknown): LeafRichTextBlock | null {
  if (!item || typeof item !== "object") return null;
  const b = item as Record<string, unknown>;
  if (b.type === "paragraph" && typeof b.text === "string") {
    return { type: "paragraph", text: b.text };
  }
  if (b.type === "heading" && typeof b.text === "string") {
    return { type: "heading", level: b.level === 3 ? 3 : 2, text: b.text };
  }
  if (b.type === "quote" && typeof b.text === "string") {
    return { type: "quote", text: b.text };
  }
  if (b.type === "list" && Array.isArray(b.items)) {
    return { type: "list", items: b.items.map((x) => String(x)) };
  }
  if (b.type === "link" && typeof b.label === "string" && typeof b.href === "string") {
    return { type: "link", label: b.label, href: b.href };
  }
  if (b.type === "image" && typeof b.key === "string") {
    return {
      type: "image",
      key: b.key,
      ...(typeof b.alt === "string" ? { alt: b.alt } : {}),
      ...(typeof b.caption === "string" ? { caption: b.caption } : {}),
    };
  }
  return null;
}

export function parseBlocks(raw: unknown): RichTextBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: RichTextBlock[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const b = item as Record<string, unknown>;
    if (b.type === "columns" && Array.isArray(b.columns)) {
      const layout: ColumnLayout =
        typeof b.layout === "string" && VALID_LAYOUTS.has(b.layout as ColumnLayout)
          ? (b.layout as ColumnLayout)
          : b.columns.length === 3
            ? "3-col"
            : "50-50";
      const expectedCols = layout === "3-col" ? 3 : 2;
      const parsedCols: LeafRichTextBlock[][] = b.columns
        .slice(0, expectedCols)
        .map((col) =>
          Array.isArray(col)
            ? col.map(parseLeafBlock).filter((x): x is LeafRichTextBlock => x !== null)
            : []
        );
      while (parsedCols.length < expectedCols) {
        parsedCols.push([]);
      }
      out.push({ type: "columns", layout, columns: parsedCols });
      continue;
    }
    const leaf = parseLeafBlock(item);
    if (leaf) out.push(leaf);
  }
  return out;
}

type DragSource =
  | { kind: "top"; index: number }
  | { kind: "col"; rowIndex: number; colIndex: number; itemIndex: number };

type DropTarget =
  | { kind: "top"; index: number }
  | { kind: "col"; rowIndex: number; colIndex: number; itemIndex: number };

function createEmptyLeaf(type: LeafRichTextBlock["type"]): LeafRichTextBlock {
  switch (type) {
    case "paragraph":
      return { type: "paragraph", text: "" };
    case "heading":
      return { type: "heading", level: 2, text: "" };
    case "quote":
      return { type: "quote", text: "" };
    case "list":
      return { type: "list", items: [""] };
    case "link":
      return { type: "link", label: "", href: "https://" };
    case "image":
      return { type: "image", key: "", alt: "", caption: "" };
  }
}

function blockLabel(block: RichTextBlock): string {
  switch (block.type) {
    case "paragraph":
      return "Párrafo";
    case "heading":
      return block.level === 3 ? "Subtítulo H3" : "Subtítulo H2";
    case "quote":
      return "Cita";
    case "list":
      return "Lista";
    case "link":
      return "Enlace";
    case "image":
      return "Imagen";
    case "columns":
      return block.layout === "3-col" ? "3 Columnas" : `Columnas (${block.layout})`;
  }
}

function layoutGridClass(layout: ColumnLayout): string {
  switch (layout) {
    case "60-40":
      return "md:grid-cols-[3fr_2fr]";
    case "40-60":
      return "md:grid-cols-[2fr_3fr]";
    case "3-col":
      return "md:grid-cols-3";
    case "50-50":
    default:
      return "md:grid-cols-2";
  }
}

const LEAF_BUTTONS: { type: LeafRichTextBlock["type"]; label: string }[] = [
  { type: "paragraph", label: "Párrafo" },
  { type: "heading", label: "Subtítulo" },
  { type: "image", label: "Imagen" },
  { type: "quote", label: "Cita" },
  { type: "list", label: "Lista" },
  { type: "link", label: "Enlace" },
];

const COLUMN_PRESETS: {
  id: string;
  label: string;
  build: () => ColumnsRichTextBlock;
}[] = [
  {
    id: "img-text",
    label: "Imagen + Texto",
    build: () => ({
      type: "columns",
      layout: "50-50",
      columns: [[createEmptyLeaf("image")], [createEmptyLeaf("paragraph")]],
    }),
  },
  {
    id: "text-img",
    label: "Texto + Imagen",
    build: () => ({
      type: "columns",
      layout: "50-50",
      columns: [[createEmptyLeaf("paragraph")], [createEmptyLeaf("image")]],
    }),
  },
  {
    id: "2-img",
    label: "2 Imágenes",
    build: () => ({
      type: "columns",
      layout: "50-50",
      columns: [[createEmptyLeaf("image")], [createEmptyLeaf("image")]],
    }),
  },
  {
    id: "3-img",
    label: "3 Imágenes",
    build: () => ({
      type: "columns",
      layout: "3-col",
      columns: [
        [createEmptyLeaf("image")],
        [createEmptyLeaf("image")],
        [createEmptyLeaf("image")],
      ],
    }),
  },
  {
    id: "2-empty",
    label: "2 Columnas vacías",
    build: () => ({
      type: "columns",
      layout: "50-50",
      columns: [[], []],
    }),
  },
];

function LeafBlockFields({
  block,
  disabled,
  uploadEntityId,
  compact = false,
  onChange,
}: {
  block: LeafRichTextBlock;
  disabled: boolean;
  uploadEntityId: string;
  compact?: boolean;
  onChange: (next: LeafRichTextBlock) => void;
}) {
  const [replacingImage, setReplacingImage] = useState(false);

  if (block.type === "paragraph") {
    return (
      <textarea
        rows={compact ? 3 : 3}
        disabled={disabled}
        value={block.text}
        onChange={(e) => onChange({ type: "paragraph", text: e.target.value })}
        placeholder="Escribe un párrafo…"
        className="w-full rounded border border-border bg-bg-subtle px-3 py-2 text-base text-fg disabled:opacity-60 md:text-sm"
      />
    );
  }

  if (block.type === "heading") {
    return (
      <div className="flex gap-2">
        <select
          disabled={disabled}
          value={block.level}
          onChange={(e) =>
            onChange({
              type: "heading",
              level: Number(e.target.value) === 3 ? 3 : 2,
              text: block.text,
            })
          }
          className="h-10 rounded border border-border bg-bg-subtle px-2 text-xs text-fg md:h-9"
        >
          <option value={2}>H2</option>
          <option value={3}>H3</option>
        </select>
        <input
          disabled={disabled}
          value={block.text}
          onChange={(e) =>
            onChange({ type: "heading", level: block.level, text: e.target.value })
          }
          placeholder="Subtítulo de sección…"
          className="h-10 flex-1 rounded border border-border bg-bg-subtle px-3 text-base font-medium text-fg disabled:opacity-60 md:h-9 md:text-sm"
        />
      </div>
    );
  }

  if (block.type === "quote") {
    return (
      <textarea
        rows={2}
        disabled={disabled}
        value={block.text}
        onChange={(e) => onChange({ type: "quote", text: e.target.value })}
        placeholder="Cita destacada o nota…"
        className="w-full rounded border-l-2 border-accent bg-bg-subtle px-3 py-2 text-base italic text-fg disabled:opacity-60 md:text-sm"
      />
    );
  }

  if (block.type === "list") {
    return (
      <textarea
        rows={3}
        disabled={disabled}
        value={block.items.join("\n")}
        onChange={(e) =>
          onChange({
            type: "list",
            items: e.target.value.split("\n"),
          })
        }
        placeholder="Un punto por línea…"
        className="w-full rounded border border-border bg-bg-subtle px-3 py-2 text-base text-fg disabled:opacity-60 md:text-sm"
      />
    );
  }

  if (block.type === "link") {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          disabled={disabled}
          value={block.label}
          onChange={(e) => onChange({ type: "link", label: e.target.value, href: block.href })}
          placeholder="Texto del enlace"
          className="h-10 rounded border border-border bg-bg-subtle px-3 text-base text-fg disabled:opacity-60 md:h-9 md:text-xs"
        />
        <input
          disabled={disabled}
          value={block.href}
          onChange={(e) => onChange({ type: "link", label: block.label, href: e.target.value })}
          placeholder="https://..."
          className="h-10 rounded border border-border bg-bg-subtle px-3 font-mono text-base text-fg disabled:opacity-60 md:h-9 md:text-xs"
        />
      </div>
    );
  }

  // Image block
  const imgUrl = publicMediaUrl(block.key);
  return (
    <div className="space-y-2.5">
      {imgUrl && !replacingImage ? (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-lg border border-border bg-bg-subtle">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgUrl}
              alt={block.alt || block.caption || "Imagen del artículo"}
              className="max-h-60 w-full object-cover"
            />
          </div>
          {!disabled && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setReplacingImage(true)}
                className="rounded border border-border bg-bg-subtle px-2.5 py-1 text-[11px] font-medium text-fg hover:border-accent"
              >
                Cambiar imagen
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    type: "image",
                    key: "",
                    alt: block.alt,
                    caption: block.caption,
                  })
                }
                className="rounded border border-border px-2.5 py-1 text-[11px] text-fg-muted hover:text-red-500"
              >
                Quitar imagen
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <MediaUploadField
            kind="post_cover"
            entityId={uploadEntityId}
            accept="image/*"
            label={compact ? "Imagen" : "Imagen del bloque"}
            hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
            currentKey={block.key || null}
            disabled={disabled}
            onUploaded={(res) => {
              onChange({
                type: "image",
                key: res.key,
                alt: block.alt ?? "",
                caption: block.caption ?? "",
              });
              setReplacingImage(false);
            }}
          />
          {replacingImage && imgUrl && (
            <button
              type="button"
              onClick={() => setReplacingImage(false)}
              className="text-[11px] text-fg-muted hover:text-fg"
            >
              Cancelar cambio
            </button>
          )}
        </div>
      )}

      <div className={compact ? "space-y-1.5" : "grid gap-2 sm:grid-cols-2"}>
        <input
          disabled={disabled}
          value={block.caption ?? ""}
          onChange={(e) =>
            onChange({
              type: "image",
              key: block.key,
              alt: block.alt,
              caption: e.target.value,
            })
          }
          maxLength={400}
          placeholder="Pie de foto (opcional)"
          className="h-9 w-full rounded border border-border bg-bg-subtle px-2.5 text-xs text-fg disabled:opacity-60"
        />
        <input
          disabled={disabled}
          value={block.alt ?? ""}
          onChange={(e) =>
            onChange({
              type: "image",
              key: block.key,
              alt: e.target.value,
              caption: block.caption,
            })
          }
          maxLength={200}
          placeholder="Descripción accesible (opcional)"
          className="h-9 w-full rounded border border-border bg-bg-subtle px-2.5 text-xs text-fg disabled:opacity-60"
        />
      </div>
    </div>
  );
}

export function RichTextBlocksEditor({
  blocks,
  uploadEntityId,
  disabled = false,
  onChange,
}: {
  blocks: RichTextBlock[];
  uploadEntityId: string;
  disabled?: boolean;
  onChange: (next: RichTextBlock[]) => void;
}) {
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const [dragSource, setDragSource] = useState<DragSource | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);

  function updateAt(index: number, nextBlock: RichTextBlock) {
    const next = [...blocks];
    next[index] = nextBlock;
    onChange(next);
  }

  function removeAt(index: number) {
    onChange(blocks.filter((_, i) => i !== index));
  }

  function moveTop(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  function addLeafTop(type: LeafRichTextBlock["type"]) {
    onChange([...blocks, createEmptyLeaf(type)]);
  }

  function addColumnsPreset(preset: ColumnsRichTextBlock) {
    onChange([...blocks, preset]);
    setPresetsOpen(false);
  }

  function updateColumnBlock(
    rowIndex: number,
    colIndex: number,
    itemIndex: number,
    nextLeaf: LeafRichTextBlock
  ) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns") return;
    const nextCols = row.columns.map((c, ci) =>
      ci === colIndex ? c.map((b, bi) => (bi === itemIndex ? nextLeaf : b)) : c
    );
    updateAt(rowIndex, { ...row, columns: nextCols });
  }

  function removeColumnBlock(rowIndex: number, colIndex: number, itemIndex: number) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns") return;
    const nextCols = row.columns.map((c, ci) =>
      ci === colIndex ? c.filter((_, bi) => bi !== itemIndex) : c
    );
    updateAt(rowIndex, { ...row, columns: nextCols });
  }

  function moveColumnBlock(rowIndex: number, colIndex: number, itemIndex: number, dir: -1 | 1) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns") return;
    const col = row.columns[colIndex];
    if (!col) return;
    const target = itemIndex + dir;
    if (target < 0 || target >= col.length) return;
    const nextCol = [...col];
    const [item] = nextCol.splice(itemIndex, 1);
    nextCol.splice(target, 0, item);
    const nextCols = row.columns.map((c, ci) => (ci === colIndex ? nextCol : c));
    updateAt(rowIndex, { ...row, columns: nextCols });
  }

  function addLeafToColumn(rowIndex: number, colIndex: number, type: LeafRichTextBlock["type"]) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns") return;
    const nextCols = row.columns.map((c, ci) =>
      ci === colIndex ? [...c, createEmptyLeaf(type)] : c
    );
    updateAt(rowIndex, { ...row, columns: nextCols });
  }

  function changeColumnLayout(rowIndex: number, nextLayout: ColumnLayout) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns") return;
    const cols = row.columns.map((c) => [...c]);
    if (nextLayout === "3-col") {
      while (cols.length < 3) cols.push([]);
      updateAt(rowIndex, { type: "columns", layout: nextLayout, columns: cols.slice(0, 3) });
    } else {
      // Preserve any blocks from col 3 by appending them into col 2
      if (cols.length > 2 && cols[2].length > 0) {
        cols[1] = [...cols[1], ...cols[2]];
      }
      while (cols.length < 2) cols.push([]);
      updateAt(rowIndex, { type: "columns", layout: nextLayout, columns: cols.slice(0, 2) });
    }
  }

  function swapTwoColumns(rowIndex: number) {
    const row = blocks[rowIndex];
    if (!row || row.type !== "columns" || row.columns.length < 2) return;
    const nextCols = [row.columns[1], row.columns[0], ...row.columns.slice(2)];
    updateAt(rowIndex, { ...row, columns: nextCols });
  }

  // ---- Drag and Drop execution ----
  function isDraggingColumns(): boolean {
    if (!dragSource || dragSource.kind !== "top") return false;
    return blocks[dragSource.index]?.type === "columns";
  }

  function executeDrop(source: DragSource, target: DropTarget) {
    // Deep-clone top-level + columns arrays safely
    const next: RichTextBlock[] = blocks.map((b) =>
      b.type === "columns"
        ? { ...b, columns: b.columns.map((c) => [...c]) }
        : { ...b }
    );

    // 1. Extract dragged block
    let moved: RichTextBlock | undefined;
    if (source.kind === "top") {
      moved = next[source.index];
      if (!moved) return;
      // Disallow nesting columns inside columns
      if (moved.type === "columns" && target.kind === "col") return;
      next.splice(source.index, 1);
    } else {
      const srcRow = next[source.rowIndex];
      if (!srcRow || srcRow.type !== "columns") return;
      const srcCol = srcRow.columns[source.colIndex];
      if (!srcCol) return;
      moved = srcCol[source.itemIndex];
      if (!moved) return;
      srcCol.splice(source.itemIndex, 1);
    }

    // 2. Insert at adjusted destination
    if (target.kind === "top") {
      let insertIdx = target.index;
      if (source.kind === "top" && source.index < insertIdx) {
        insertIdx -= 1;
      }
      insertIdx = Math.max(0, Math.min(next.length, insertIdx));
      next.splice(insertIdx, 0, moved);
    } else {
      if (moved.type === "columns") return;
      let dstRowIdx = target.rowIndex;
      if (source.kind === "top" && source.index < dstRowIdx) {
        dstRowIdx -= 1;
      }
      const dstRow = next[dstRowIdx];
      if (!dstRow || dstRow.type !== "columns") return;
      const dstCol = dstRow.columns[target.colIndex];
      if (!dstCol) return;

      let insertIdx = target.itemIndex;
      if (
        source.kind === "col" &&
        source.rowIndex === target.rowIndex &&
        source.colIndex === target.colIndex &&
        source.itemIndex < insertIdx
      ) {
        insertIdx -= 1;
      }
      insertIdx = Math.max(0, Math.min(dstCol.length, insertIdx));
      dstCol.splice(insertIdx, 0, moved);
    }

    onChange(next);
  }

  function clearDrag() {
    setDragSource(null);
    setDropTarget(null);
    setArmedKey(null);
  }

  function handleStartDrag(e: DragEvent, source: DragSource) {
    e.stopPropagation();
    setDragSource(source);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", JSON.stringify(source));
  }

  function handleDragOverTop(e: DragEvent, rowIndex: number) {
    if (!dragSource) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setDropTarget({ kind: "top", index: after ? rowIndex + 1 : rowIndex });
  }

  function handleDropTop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (dragSource && dropTarget) {
      executeDrop(dragSource, dropTarget);
    }
    clearDrag();
  }

  function handleDragOverColItem(
    e: DragEvent,
    rowIndex: number,
    colIndex: number,
    itemIndex: number
  ) {
    if (!dragSource || isDraggingColumns()) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setDropTarget({
      kind: "col",
      rowIndex,
      colIndex,
      itemIndex: after ? itemIndex + 1 : itemIndex,
    });
  }

  function handleDragOverColContainer(
    e: DragEvent,
    rowIndex: number,
    colIndex: number,
    colLength: number
  ) {
    if (!dragSource || isDraggingColumns()) return;
    e.preventDefault();
    e.stopPropagation();
    setDropTarget({
      kind: "col",
      rowIndex,
      colIndex,
      itemIndex: colLength,
    });
  }

  function handleDropCol(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (dragSource && dropTarget && !isDraggingColumns()) {
      executeDrop(dragSource, dropTarget);
    }
    clearDrag();
  }

  return (
    <div className="space-y-3" onDragEnd={clearDrag}>
      {blocks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-bg-subtle/40 p-5 text-center text-xs text-fg-muted">
          Aún no hay bloques. Agrega un párrafo, imagen o columnas abajo. Puedes arrastrar bloques
          para reordenarlos o moverlos entre columnas.
        </div>
      ) : (
        <div className="space-y-2.5">
          {blocks.map((block, idx) => {
            const topKey = `top-${idx}`;
            const isDraggingThis =
              dragSource?.kind === "top" && dragSource.index === idx;
            const showTopBefore =
              dropTarget?.kind === "top" && dropTarget.index === idx;
            const showTopAfter =
              idx === blocks.length - 1 &&
              dropTarget?.kind === "top" &&
              dropTarget.index === blocks.length;

            return (
              <div key={idx} className="space-y-1.5">
                {showTopBefore && (
                  <div className="h-1 rounded-full bg-accent transition-all" />
                )}

                <div
                  draggable={!disabled && armedKey === topKey}
                  onDragStart={(e) => handleStartDrag(e, { kind: "top", index: idx })}
                  onDragOver={(e) => handleDragOverTop(e, idx)}
                  onDrop={handleDropTop}
                  className={`rounded-lg border bg-bg p-3.5 space-y-2.5 transition ${
                    isDraggingThis
                      ? "border-accent/60 opacity-45"
                      : block.type === "columns"
                        ? "border-accent/35 bg-bg-subtle/20"
                        : "border-border"
                  }`}
                >
                  {/* Row header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {!disabled && (
                        <button
                          type="button"
                          onPointerDown={() => setArmedKey(topKey)}
                          onPointerUp={() => setArmedKey(null)}
                          onPointerLeave={() => {
                            if (!dragSource) setArmedKey(null);
                          }}
                          title="Arrastra para reordenar"
                          aria-label="Arrastrar bloque"
                          className="flex h-8 w-7 cursor-grab items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg active:cursor-grabbing"
                        >
                          <GripVertical className="h-4 w-4" />
                        </button>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                        {block.type === "image" && <ImageIcon className="h-3 w-3 text-accent" />}
                        {block.type === "columns" && <Columns2 className="h-3 w-3 text-accent" />}
                        <span>{blockLabel(block)}</span>
                      </span>
                    </div>

                    {!disabled && (
                      <div className="flex flex-wrap items-center gap-1">
                        {block.type === "columns" && (
                          <>
                            <select
                              aria-label="Distribución de columnas"
                              value={block.layout}
                              onChange={(e) =>
                                changeColumnLayout(idx, e.target.value as ColumnLayout)
                              }
                              className="h-8 rounded border border-border bg-bg px-2 text-[11px] text-fg sm:h-7"
                            >
                              <option value="50-50">50 / 50</option>
                              <option value="60-40">60 / 40</option>
                              <option value="40-60">40 / 60</option>
                              <option value="3-col">3 columnas</option>
                            </select>
                            {block.layout !== "3-col" && (
                              <button
                                type="button"
                                onClick={() => swapTwoColumns(idx)}
                                title="Intercambiar izquierda y derecha"
                                className="inline-flex h-8 items-center gap-1 rounded border border-border bg-bg px-2 text-[11px] text-fg-muted hover:text-fg sm:h-7"
                              >
                                <ArrowLeftRight className="h-3 w-3" />
                                <span className="hidden sm:inline">Intercambiar</span>
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveTop(idx, -1)}
                          aria-label="Subir bloque"
                          className="flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                        >
                          <ArrowUp className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === blocks.length - 1}
                          onClick={() => moveTop(idx, 1)}
                          aria-label="Bajar bloque"
                          className="flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                        >
                          <ArrowDown className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAt(idx)}
                          aria-label="Eliminar bloque"
                          className="flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-red-500 sm:h-7 sm:w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row body */}
                  {block.type === "columns" ? (
                    <div className={`grid gap-3 ${layoutGridClass(block.layout)}`}>
                      {block.columns.map((col, colIdx) => {
                        const isColDropHighlight =
                          dropTarget?.kind === "col" &&
                          dropTarget.rowIndex === idx &&
                          dropTarget.colIndex === colIdx &&
                          !isDraggingColumns();

                        return (
                          <div
                            key={colIdx}
                            onDragOver={(e) =>
                              handleDragOverColContainer(e, idx, colIdx, col.length)
                            }
                            onDrop={handleDropCol}
                            className={`flex flex-col justify-between gap-2 rounded-lg border border-dashed p-2.5 transition ${
                              isColDropHighlight
                                ? "border-accent bg-accent/10"
                                : "border-border bg-bg"
                            }`}
                          >
                            <div className="space-y-2">
                              <p className="text-[10px] font-medium uppercase tracking-wider text-fg-muted">
                                Columna {colIdx + 1}
                              </p>

                              {col.length === 0 ? (
                                <p className="py-5 text-center text-[11px] text-fg-muted">
                                  {isColDropHighlight
                                    ? "Suelta el bloque aquí"
                                    : "Arrastra un bloque aquí o agrega uno abajo"}
                                </p>
                              ) : (
                                col.map((leaf, itemIdx) => {
                                  const leafKey = `col-${idx}-${colIdx}-${itemIdx}`;
                                  const isDraggingLeaf =
                                    dragSource?.kind === "col" &&
                                    dragSource.rowIndex === idx &&
                                    dragSource.colIndex === colIdx &&
                                    dragSource.itemIndex === itemIdx;
                                  const showLeafBefore =
                                    dropTarget?.kind === "col" &&
                                    dropTarget.rowIndex === idx &&
                                    dropTarget.colIndex === colIdx &&
                                    dropTarget.itemIndex === itemIdx;
                                  const showLeafAfter =
                                    itemIdx === col.length - 1 &&
                                    dropTarget?.kind === "col" &&
                                    dropTarget.rowIndex === idx &&
                                    dropTarget.colIndex === colIdx &&
                                    dropTarget.itemIndex === col.length;

                                  return (
                                    <div key={itemIdx} className="space-y-1">
                                      {showLeafBefore && (
                                        <div className="h-1 rounded-full bg-accent" />
                                      )}
                                      <div
                                        draggable={!disabled && armedKey === leafKey}
                                        onDragStart={(e) =>
                                          handleStartDrag(e, {
                                            kind: "col",
                                            rowIndex: idx,
                                            colIndex: colIdx,
                                            itemIndex: itemIdx,
                                          })
                                        }
                                        onDragOver={(e) =>
                                          handleDragOverColItem(e, idx, colIdx, itemIdx)
                                        }
                                        onDrop={handleDropCol}
                                        className={`rounded-md border border-border bg-bg p-2.5 space-y-2 transition ${
                                          isDraggingLeaf ? "border-accent opacity-45" : ""
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1">
                                          <div className="flex items-center gap-1">
                                            {!disabled && (
                                              <button
                                                type="button"
                                                onPointerDown={() => setArmedKey(leafKey)}
                                                onPointerUp={() => setArmedKey(null)}
                                                onPointerLeave={() => {
                                                  if (!dragSource) setArmedKey(null);
                                                }}
                                                title="Arrastra para mover"
                                                aria-label="Arrastrar bloque"
                                                className="flex h-6 w-6 cursor-grab items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg active:cursor-grabbing"
                                              >
                                                <GripVertical className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                                              {blockLabel(leaf)}
                                            </span>
                                          </div>
                                          {!disabled && (
                                            <div className="flex items-center gap-0.5">
                                              <button
                                                type="button"
                                                disabled={itemIdx === 0}
                                                onClick={() =>
                                                  moveColumnBlock(idx, colIdx, itemIdx, -1)
                                                }
                                                aria-label="Subir"
                                                className="flex h-6 w-6 items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-30"
                                              >
                                                <ArrowUp className="h-3 w-3" />
                                              </button>
                                              <button
                                                type="button"
                                                disabled={itemIdx === col.length - 1}
                                                onClick={() =>
                                                  moveColumnBlock(idx, colIdx, itemIdx, 1)
                                                }
                                                aria-label="Bajar"
                                                className="flex h-6 w-6 items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg disabled:opacity-30"
                                              >
                                                <ArrowDown className="h-3 w-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  removeColumnBlock(idx, colIdx, itemIdx)
                                                }
                                                aria-label="Quitar"
                                                className="flex h-6 w-6 items-center justify-center rounded text-fg-muted hover:text-red-500"
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </button>
                                            </div>
                                          )}
                                        </div>

                                        <LeafBlockFields
                                          block={leaf}
                                          disabled={disabled}
                                          uploadEntityId={uploadEntityId}
                                          compact
                                          onChange={(nextLeaf) =>
                                            updateColumnBlock(idx, colIdx, itemIdx, nextLeaf)
                                          }
                                        />
                                      </div>
                                      {showLeafAfter && (
                                        <div className="h-1 rounded-full bg-accent" />
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            {!disabled && (
                              <div className="flex flex-wrap gap-1 border-t border-border/60 pt-2">
                                {(
                                  [
                                    ["paragraph", "Párrafo"],
                                    ["image", "Imagen"],
                                    ["heading", "Subtítulo"],
                                    ["quote", "Cita"],
                                  ] as const
                                ).map(([t, lbl]) => (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => addLeafToColumn(idx, colIdx, t)}
                                    className="inline-flex items-center gap-0.5 rounded border border-border bg-bg-subtle/60 px-2 py-0.5 text-[11px] text-fg-muted hover:border-accent hover:text-fg"
                                  >
                                    <Plus className="h-2.5 w-2.5" />
                                    <span>{lbl}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <LeafBlockFields
                      block={block}
                      disabled={disabled}
                      uploadEntityId={uploadEntityId}
                      onChange={(nextLeaf) => updateAt(idx, nextLeaf)}
                    />
                  )}
                </div>

                {showTopAfter && (
                  <div className="h-1 rounded-full bg-accent transition-all" />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Add Block Toolbar */}
      {!disabled && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {LEAF_BUTTONS.map(({ type, label }) => (
              <button
                key={type}
                type="button"
                onClick={() => addLeafTop(type)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 py-1 text-xs text-fg-muted hover:border-accent hover:text-fg"
              >
                <Plus className="h-3 w-3" />
                <span>{label}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setPresetsOpen((v) => !v)}
              aria-expanded={presetsOpen}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                presetsOpen
                  ? "border-accent bg-accent/15 text-fg"
                  : "border-accent/40 bg-accent/5 text-fg hover:border-accent"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5 text-accent" />
              <span>+ Columnas</span>
            </button>
          </div>

          {presetsOpen && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/5 p-2.5">
              <span className="mr-1 text-[11px] font-medium text-fg-muted">
                Elige un diseño:
              </span>
              {COLUMN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => addColumnsPreset(preset.build())}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 py-1 text-xs text-fg hover:border-accent"
                >
                  <Plus className="h-3 w-3 text-accent" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
