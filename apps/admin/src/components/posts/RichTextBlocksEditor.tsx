"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Columns2,
  GripVertical,
  ImageIcon,
  Plus,
  Sparkles,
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

export function createEmptyLeaf(type: LeafRichTextBlock["type"]): LeafRichTextBlock {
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

export const LEAF_BUTTONS: { type: LeafRichTextBlock["type"]; label: string }[] = [
  { type: "paragraph", label: "Párrafo" },
  { type: "heading", label: "Subtítulo" },
  { type: "image", label: "Imagen" },
  { type: "quote", label: "Cita" },
  { type: "list", label: "Lista" },
  { type: "link", label: "Enlace" },
];

export const COLUMN_PRESETS: {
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

export function inferAltFromFilename(filename: string, fallback = ""): string {
  const base = filename.replace(/\.[^.]+$/, "").trim();
  // Skip camera/screenshot/UUID/numeric-only names
  const isGeneric =
    /^(img|dsc|pxl|photo|image|screenshot|captura|whatsapp|pic|file|untitled)[_\-\s0-9]*$/i.test(
      base
    ) ||
    /^[0-9a-f-]{16,}$/i.test(base) ||
    /^[0-9_\-\s]+$/.test(base);
  if (isGeneric || base.length < 3) {
    return fallback.trim().slice(0, 200);
  }
  const cleaned = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)).slice(0, 200);
}

export function extractFirstParagraphText(blocks: RichTextBlock[]): string {
  for (const b of blocks) {
    if (b.type === "paragraph" && b.text.trim()) {
      return b.text.trim();
    }
    if (b.type === "columns") {
      for (const col of b.columns) {
        for (const leaf of col) {
          if (leaf.type === "paragraph" && leaf.text.trim()) {
            return leaf.text.trim();
          }
        }
      }
    }
  }
  return "";
}

export function ensureBlocksAltText(
  blocks: RichTextBlock[],
  fallbackTitle: string
): RichTextBlock[] {
  const fallback = fallbackTitle.trim() || "Imagen de Galene";
  const fixLeaf = (leaf: LeafRichTextBlock): LeafRichTextBlock => {
    if (leaf.type !== "image" || !leaf.key) return leaf;
    const alt = leaf.alt?.trim() || leaf.caption?.trim() || fallback;
    return {
      ...leaf,
      alt: alt.slice(0, 200),
    };
  };
  return blocks.map((b) =>
    b.type === "columns"
      ? { ...b, columns: b.columns.map((col) => col.map(fixLeaf)) }
      : fixLeaf(b)
  );
}

export function countImagesStatus(blocks: RichTextBlock[]): { total: number; withAlt: number } {
  let total = 0;
  let withAlt = 0;
  const check = (leaf: LeafRichTextBlock) => {
    if (leaf.type === "image" && leaf.key) {
      total += 1;
      if (leaf.alt?.trim() || leaf.caption?.trim()) withAlt += 1;
    }
  };
  for (const b of blocks) {
    if (b.type === "columns") {
      for (const col of b.columns) col.forEach(check);
    } else {
      check(b);
    }
  }
  return { total, withAlt };
}

type DragSource =
  | { kind: "top"; index: number }
  | { kind: "col"; rowIndex: number; colIndex: number; itemIndex: number };

export type PaletteDragPayload =
  | { kind: "palette-leaf"; blockType: LeafRichTextBlock["type"] }
  | { kind: "palette-columns"; presetId: string };

type DropTarget =
  | { kind: "top"; index: number }
  | { kind: "col"; rowIndex: number; colIndex: number; itemIndex: number };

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

function layoutContainerGridClass(layout: ColumnLayout): string {
  switch (layout) {
    case "60-40":
      return "@md:grid-cols-[3fr_2fr]";
    case "40-60":
      return "@md:grid-cols-[2fr_3fr]";
    case "3-col":
      return "@md:grid-cols-3";
    case "50-50":
    default:
      return "@md:grid-cols-2";
  }
}

function AutoGrowTextarea({
  value,
  onChange,
  placeholder,
  disabled,
  className,
  minRows = 1,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  minRows?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`resize-none overflow-hidden ${className ?? ""}`}
    />
  );
}

function renderCleanLeaf(block: LeafRichTextBlock, key: string | number) {
  if (block.type === "paragraph") {
    if (!block.text.trim()) return null;
    return (
      <p
        key={key}
        className="whitespace-pre-line break-words [overflow-wrap:anywhere] text-[17px] leading-[1.75] text-[#2B3050]"
      >
        {block.text}
      </p>
    );
  }
  if (block.type === "heading") {
    if (!block.text.trim()) return null;
    if (block.level === 3) {
      return (
        <h3
          key={key}
          className="break-words pt-2 font-serif text-[23px] leading-[1.2] text-[#1F2340]"
        >
          {block.text}
        </h3>
      );
    }
    return (
      <h2
        key={key}
        className="break-words pt-3 font-serif text-[29px] leading-[1.2] text-[#1F2340]"
      >
        {block.text}
      </h2>
    );
  }
  if (block.type === "quote") {
    if (!block.text.trim()) return null;
    return (
      <blockquote
        key={key}
        className="break-words [overflow-wrap:anywhere] rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-[16px] italic leading-relaxed text-[#5A6B7E]"
      >
        {block.text}
      </blockquote>
    );
  }
  if (block.type === "list") {
    const items = block.items.map((x) => x.trim()).filter(Boolean);
    if (items.length === 0) return null;
    return (
      <ul
        key={key}
        className="list-disc space-y-2 pl-6 text-[17px] leading-[1.75] text-[#2B3050]"
      >
        {items.map((item, i) => (
          <li key={i} className="break-words [overflow-wrap:anywhere]">
            {item}
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "link") {
    if (!block.label.trim()) return null;
    return (
      <p key={key} className="break-words text-[17px]">
        <span className="underline decoration-[#B8893E] underline-offset-4 text-[#1F2340]">
          {block.label}
        </span>
      </p>
    );
  }
  if (block.type === "image") {
    const src = publicMediaUrl(block.key);
    if (!src) return null;
    return (
      <figure key={key} className="space-y-2">
        <div className="overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={block.alt || block.caption || ""}
            className="w-full object-cover"
          />
        </div>
        {block.caption?.trim() && (
          <figcaption className="text-[13px] leading-relaxed text-[#5A6B7E]">
            {block.caption}
          </figcaption>
        )}
      </figure>
    );
  }
  return null;
}

function LeafBlockFields({
  block,
  disabled,
  uploadEntityId,
  defaultAltFallback,
  canvasMode,
  compact = false,
  onChange,
}: {
  block: LeafRichTextBlock;
  disabled: boolean;
  uploadEntityId: string;
  defaultAltFallback: string;
  canvasMode: boolean;
  compact?: boolean;
  onChange: (next: LeafRichTextBlock) => void;
}) {
  const [replacingImage, setReplacingImage] = useState(false);

  if (block.type === "paragraph") {
    if (canvasMode) {
      return (
        <AutoGrowTextarea
          minRows={2}
          disabled={disabled}
          value={block.text}
          onChange={(val) => onChange({ type: "paragraph", text: val })}
          placeholder="Escribe aquí tu párrafo…"
          className="w-full bg-transparent text-[17px] leading-[1.75] text-[#2B3050] placeholder:text-[#9CA3AF] focus:outline-none break-words"
        />
      );
    }
    return (
      <textarea
        rows={3}
        disabled={disabled}
        value={block.text}
        onChange={(e) => onChange({ type: "paragraph", text: e.target.value })}
        placeholder="Escribe un párrafo…"
        className="w-full rounded border border-border bg-bg-subtle px-3 py-2 text-base text-fg disabled:opacity-60 md:text-sm"
      />
    );
  }

  if (block.type === "heading") {
    if (canvasMode) {
      return (
        <div className="flex items-baseline gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onChange({
                type: "heading",
                level: block.level === 2 ? 3 : 2,
                text: block.text,
              })
            }
            title="Cambiar tamaño de subtítulo (H2 / H3)"
            className="shrink-0 rounded border border-[#E6E0D6] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6B5430] hover:border-[#B8893E]"
          >
            H{block.level}
          </button>
          <input
            disabled={disabled}
            value={block.text}
            onChange={(e) =>
              onChange({ type: "heading", level: block.level, text: e.target.value })
            }
            placeholder="Subtítulo de sección…"
            className={`min-w-0 flex-1 bg-transparent font-serif leading-[1.2] text-[#1F2340] placeholder:text-[#9CA3AF] focus:outline-none ${
              block.level === 3 ? "text-[22px]" : "text-[28px]"
            }`}
          />
        </div>
      );
    }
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
    if (canvasMode) {
      return (
        <div className="rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-5 py-3.5">
          <AutoGrowTextarea
            minRows={2}
            disabled={disabled}
            value={block.text}
            onChange={(val) => onChange({ type: "quote", text: val })}
            placeholder="Escribe una cita destacada o reflexión…"
            className="w-full bg-transparent text-[16px] italic leading-relaxed text-[#5A6B7E] placeholder:text-[#8E96A4] focus:outline-none"
          />
        </div>
      );
    }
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
    if (canvasMode) {
      return (
        <div className="space-y-1 pl-2">
          <AutoGrowTextarea
            minRows={2}
            disabled={disabled}
            value={block.items.join("\n")}
            onChange={(val) => onChange({ type: "list", items: val.split("\n") })}
            placeholder={"• Primer punto\n• Segundo punto (uno por línea)"}
            className="w-full border-l-2 border-[#E6D9C2] bg-transparent pl-3 text-[16px] leading-[1.75] text-[#2B3050] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          <p className="text-[11px] text-[#8E96A4]">Cada línea se convierte en una viñeta.</p>
        </div>
      );
    }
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
      <div className={compact ? "space-y-1.5" : "grid gap-2 @md:grid-cols-2"}>
        <input
          disabled={disabled}
          value={block.label}
          onChange={(e) => onChange({ type: "link", label: e.target.value, href: block.href })}
          placeholder="Texto del enlace (ej. Ver estudio)"
          className={
            canvasMode
              ? "h-9 w-full rounded-md border border-[#E6E0D6] bg-white px-3 text-sm text-[#1F2340] underline decoration-[#B8893E] underline-offset-4 placeholder:no-underline"
              : "h-10 rounded border border-border bg-bg-subtle px-3 text-base text-fg disabled:opacity-60 md:h-9 md:text-xs"
          }
        />
        <input
          disabled={disabled}
          value={block.href}
          onChange={(e) => onChange({ type: "link", label: block.label, href: e.target.value })}
          placeholder="https://..."
          className={
            canvasMode
              ? "h-9 w-full rounded-md border border-[#E6E0D6] bg-white px-3 font-mono text-xs text-[#5A6B7E]"
              : "h-10 rounded border border-border bg-bg-subtle px-3 font-mono text-base text-fg disabled:opacity-60 md:h-9 md:text-xs"
          }
        />
      </div>
    );
  }

  // Image block with smart auto-alt
  const imgUrl = publicMediaUrl(block.key);
  const effectiveAlt = block.alt?.trim() || "";
  const hasAlt = Boolean(effectiveAlt);

  return (
    <div className="space-y-2">
      {imgUrl && !replacingImage ? (
        <div className="group/img relative overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imgUrl}
            alt={effectiveAlt || block.caption || "Imagen del artículo"}
            className="max-h-[420px] w-full object-cover"
          />
          {!disabled && (
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReplacingImage(true)}
                className="rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 px-2.5 py-1 text-[11px] font-medium text-[#1F2340] shadow-sm backdrop-blur-xs hover:border-[#B8893E]"
              >
                Cambiar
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
                className="rounded-md border border-[#E6E0D6] bg-[#FBF8F3]/95 px-2.5 py-1 text-[11px] text-[#5A6B7E] shadow-sm backdrop-blur-xs hover:text-red-600"
              >
                Quitar
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-1.5 rounded-xl border border-[#E6E0D6] bg-white/80 p-3 text-[#1F2340]">
          <MediaUploadField
            kind="post_cover"
            entityId={uploadEntityId}
            accept="image/*"
            label={compact ? "Subir imagen" : "Subir imagen al bloque"}
            hint="JPG, PNG, WebP, HEIC… · máx. 20 MB"
            currentKey={block.key || null}
            disabled={disabled}
            onUploaded={(res, file) => {
              const autoAlt =
                block.alt?.trim() ||
                block.caption?.trim() ||
                inferAltFromFilename(file.name, defaultAltFallback);
              onChange({
                type: "image",
                key: res.key,
                alt: autoAlt,
                caption: block.caption ?? "",
              });
              setReplacingImage(false);
            }}
          />
          {replacingImage && imgUrl && (
            <button
              type="button"
              onClick={() => setReplacingImage(false)}
              className="text-[11px] text-[#5A6B7E] hover:text-[#1F2340]"
            >
              Cancelar cambio
            </button>
          )}
        </div>
      )}

      {/* Inline Caption + Guided Auto-Alt */}
      <div className="space-y-1.5">
        <input
          disabled={disabled}
          value={block.caption ?? ""}
          onChange={(e) => {
            const nextCaption = e.target.value;
            const prevCaption = block.caption ?? "";
            // Auto-sync alt if alt was empty or mirrored previous caption
            const shouldSyncAlt = !block.alt?.trim() || block.alt === prevCaption;
            onChange({
              type: "image",
              key: block.key,
              caption: nextCaption,
              alt: shouldSyncAlt ? nextCaption.slice(0, 200) : block.alt,
            });
          }}
          maxLength={400}
          placeholder="Pie de foto visible debajo de la imagen (opcional)…"
          className={
            canvasMode
              ? "w-full bg-transparent text-[13px] italic text-[#5A6B7E] placeholder:text-[#9CA3AF] focus:outline-none"
              : "h-9 w-full rounded border border-border bg-bg-subtle px-2.5 text-xs text-fg disabled:opacity-60"
          }
        />

        {block.key && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#E6E0D6] bg-white/75 px-2.5 py-1.5">
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                hasAlt
                  ? "bg-emerald-500/15 text-emerald-800"
                  : "bg-amber-500/15 text-amber-800"
              }`}
            >
              {hasAlt ? (
                <>
                  <Check className="h-2.5 w-2.5" />
                  <span>Alt SEO</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Alt auto</span>
                </>
              )}
            </span>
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
              placeholder={
                defaultAltFallback
                  ? `Automático: "${defaultAltFallback.slice(0, 45)}"`
                  : "Describe brevemente la foto para Google…"
              }
              className="min-w-0 flex-1 bg-transparent text-[11px] text-[#2B3050] placeholder:text-[#8E96A4] focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function RichTextBlocksEditor({
  blocks,
  uploadEntityId,
  disabled = false,
  canvasMode = false,
  cleanPreview = false,
  hideToolbar = false,
  defaultAltFallback = "",
  externalDrag = null,
  onExternalDragEnd,
  onChange,
}: {
  blocks: RichTextBlock[];
  uploadEntityId: string;
  disabled?: boolean;
  canvasMode?: boolean;
  cleanPreview?: boolean;
  hideToolbar?: boolean;
  defaultAltFallback?: string;
  externalDrag?: PaletteDragPayload | null;
  onExternalDragEnd?: () => void;
  onChange: (next: RichTextBlock[]) => void;
}) {
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const [dragSource, setDragSource] = useState<DragSource | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [presetsOpen, setPresetsOpen] = useState(false);

  // Pure clean preview mode — renders the exact live Galene article with zero edit chrome
  if (cleanPreview) {
    if (blocks.length === 0) {
      return (
        <p className="text-sm italic text-[#8E96A4]">
          Aún no has agregado contenido a esta publicación.
        </p>
      );
    }
    return (
      <div className="space-y-5">
        {blocks.map((block, i) => {
          if (block.type === "columns") {
            return (
              <div
                key={i}
                className={`grid items-start gap-6 ${layoutContainerGridClass(block.layout)}`}
              >
                {block.columns.map((col, ci) => (
                  <div key={ci} className="min-w-0 space-y-4">
                    {col.map((leaf, li) => renderCleanLeaf(leaf, `${i}-${ci}-${li}`))}
                  </div>
                ))}
              </div>
            );
          }
          return renderCleanLeaf(block, i);
        })}
      </div>
    );
  }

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

  const hasActiveDrag = Boolean(dragSource || externalDrag);

  function isDraggingColumns(): boolean {
    if (externalDrag?.kind === "palette-columns") return true;
    if (!dragSource || dragSource.kind !== "top") return false;
    return blocks[dragSource.index]?.type === "columns";
  }

  function buildPaletteBlock(payload: PaletteDragPayload): RichTextBlock | null {
    if (payload.kind === "palette-leaf") {
      return createEmptyLeaf(payload.blockType);
    }
    const preset = COLUMN_PRESETS.find((p) => p.id === payload.presetId);
    return preset ? preset.build() : null;
  }

  function executePaletteDrop(payload: PaletteDragPayload, target: DropTarget) {
    const created = buildPaletteBlock(payload);
    if (!created) return;

    const next: RichTextBlock[] = blocks.map((b) =>
      b.type === "columns"
        ? { ...b, columns: b.columns.map((c) => [...c]) }
        : { ...b }
    );

    if (target.kind === "top") {
      const insertIdx = Math.max(0, Math.min(next.length, target.index));
      next.splice(insertIdx, 0, created);
    } else {
      if (created.type === "columns") return;
      const dstRow = next[target.rowIndex];
      if (!dstRow || dstRow.type !== "columns") return;
      const dstCol = dstRow.columns[target.colIndex];
      if (!dstCol) return;
      const insertIdx = Math.max(0, Math.min(dstCol.length, target.itemIndex));
      dstCol.splice(insertIdx, 0, created);
    }

    onChange(next);
  }

  function executeDrop(source: DragSource, target: DropTarget) {
    const next: RichTextBlock[] = blocks.map((b) =>
      b.type === "columns"
        ? { ...b, columns: b.columns.map((c) => [...c]) }
        : { ...b }
    );

    let moved: RichTextBlock | undefined;
    if (source.kind === "top") {
      moved = next[source.index];
      if (!moved) return;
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
    onExternalDragEnd?.();
  }

  function handleStartDrag(e: DragEvent, source: DragSource) {
    e.stopPropagation();
    setDragSource(source);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", JSON.stringify(source));
  }

  function handleDragOverTop(e: DragEvent, rowIndex: number) {
    if (!hasActiveDrag) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = externalDrag ? "copy" : "move";
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    setDropTarget({ kind: "top", index: after ? rowIndex + 1 : rowIndex });
  }

  function handleDropTop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (externalDrag && dropTarget) {
      executePaletteDrop(externalDrag, dropTarget);
    } else if (dragSource && dropTarget) {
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
    if (!hasActiveDrag || isDraggingColumns()) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = externalDrag ? "copy" : "move";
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
    if (!hasActiveDrag || isDraggingColumns()) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = externalDrag ? "copy" : "move";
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
    if (isDraggingColumns()) {
      clearDrag();
      return;
    }
    if (externalDrag && dropTarget) {
      executePaletteDrop(externalDrag, dropTarget);
    } else if (dragSource && dropTarget) {
      executeDrop(dragSource, dropTarget);
    }
    clearDrag();
  }

  function handleDragOverEmptyOrEnd(e: DragEvent) {
    if (!hasActiveDrag) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = externalDrag ? "copy" : "move";
    setDropTarget({ kind: "top", index: blocks.length });
  }

  return (
    <div className="space-y-3" onDragEnd={clearDrag}>
      {blocks.length === 0 ? (
        <div
          onDragOver={handleDragOverEmptyOrEnd}
          onDrop={handleDropTop}
          className={
            canvasMode
              ? `rounded-2xl border-2 border-dashed p-7 text-center text-xs transition ${
                  hasActiveDrag
                    ? "border-[#B8893E] bg-[#B8893E]/10 font-medium text-[#1F2340]"
                    : "border-[#D8CBB8] bg-[#F3EBDD]/50 text-[#5A6B7E]"
                }`
              : "rounded-lg border border-dashed border-border bg-bg-subtle/40 p-5 text-center text-xs text-fg-muted"
          }
        >
          {hasActiveDrag
            ? "Suelta aquí para agregar este bloque a la página"
            : canvasMode
              ? "Arrastra o haz clic en cualquier bloque de la barra de arriba para empezar a construir tu página."
              : "Aún no hay bloques. Agrega un párrafo, imagen o columnas abajo."}
        </div>
      ) : (
        <div className="space-y-3">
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
                  <div className="h-1 rounded-full bg-[#B8893E] transition-all" />
                )}

                <div
                  draggable={!disabled && armedKey === topKey}
                  onDragStart={(e) => handleStartDrag(e, { kind: "top", index: idx })}
                  onDragOver={(e) => handleDragOverTop(e, idx)}
                  onDrop={handleDropTop}
                  className={
                    canvasMode
                      ? `group/row rounded-xl border p-3 transition space-y-2 ${
                          isDraggingThis
                            ? "border-[#B8893E] opacity-45"
                            : block.type === "columns"
                              ? "border-[#E6D9C2] bg-[#F3EBDD]/35"
                              : "border-transparent hover:border-[#E6E0D6] focus-within:border-[#D8CBB8] focus-within:bg-white/40"
                        }`
                      : `rounded-lg border bg-bg p-3.5 space-y-2.5 transition ${
                          isDraggingThis
                            ? "border-accent/60 opacity-45"
                            : block.type === "columns"
                              ? "border-accent/35 bg-bg-subtle/20"
                              : "border-border"
                        }`
                  }
                >
                  {/* Row header / controls */}
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 ${
                      canvasMode && block.type !== "columns"
                        ? "opacity-75 transition group-hover/row:opacity-100 group-focus-within/row:opacity-100"
                        : ""
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      {!disabled && (
                        <button
                          type="button"
                          onPointerDown={() => setArmedKey(topKey)}
                          onPointerUp={() => setArmedKey(null)}
                          onPointerLeave={() => {
                            if (!dragSource) setArmedKey(null);
                          }}
                          title="Arrastra para mover"
                          aria-label="Arrastrar bloque"
                          className={
                            canvasMode
                              ? "flex h-7 w-6 cursor-grab items-center justify-center rounded text-[#8E96A4] hover:bg-[#EFE7D9] hover:text-[#1F2340] active:cursor-grabbing"
                              : "flex h-8 w-7 cursor-grab items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg active:cursor-grabbing"
                          }
                        >
                          <GripVertical className="h-4 w-4" />
                        </button>
                      )}
                      <span
                        className={
                          canvasMode
                            ? "inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#8E96A4]"
                            : "inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted"
                        }
                      >
                        {block.type === "image" && (
                          <ImageIcon className="h-3 w-3 text-[#B8893E]" />
                        )}
                        {block.type === "columns" && (
                          <Columns2 className="h-3 w-3 text-[#B8893E]" />
                        )}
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
                              className={
                                canvasMode
                                  ? "h-7 rounded border border-[#E6E0D6] bg-white px-2 text-[11px] text-[#1F2340]"
                                  : "h-8 rounded border border-border bg-bg px-2 text-[11px] text-fg sm:h-7"
                              }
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
                                className={
                                  canvasMode
                                    ? "inline-flex h-7 items-center gap-1 rounded border border-[#E6E0D6] bg-white px-2 text-[11px] text-[#5A6B7E] hover:text-[#1F2340]"
                                    : "inline-flex h-8 items-center gap-1 rounded border border-border bg-bg px-2 text-[11px] text-fg-muted hover:text-fg sm:h-7"
                                }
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
                          className={
                            canvasMode
                              ? "flex h-7 w-7 items-center justify-center rounded border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                              : "flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                          }
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === blocks.length - 1}
                          onClick={() => moveTop(idx, 1)}
                          aria-label="Bajar bloque"
                          className={
                            canvasMode
                              ? "flex h-7 w-7 items-center justify-center rounded border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-[#1F2340] disabled:opacity-30"
                              : "flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                          }
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeAt(idx)}
                          aria-label="Eliminar bloque"
                          className={
                            canvasMode
                              ? "flex h-7 w-7 items-center justify-center rounded border border-[#E6E0D6] bg-white text-[#5A6B7E] hover:text-red-600"
                              : "flex h-9 w-9 items-center justify-center rounded border border-border text-fg-muted hover:text-red-500 sm:h-7 sm:w-7"
                          }
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Row body */}
                  {block.type === "columns" ? (
                    <div
                      className={`grid items-start gap-4 ${layoutContainerGridClass(block.layout)}`}
                    >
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
                            className={`min-w-0 flex flex-col justify-between gap-2.5 rounded-xl border border-dashed p-2.5 transition ${
                              isColDropHighlight
                                ? "border-[#B8893E] bg-[#B8893E]/10"
                                : canvasMode
                                  ? "border-[#E6D9C2] bg-[#FBF8F3]/75"
                                  : "border-border bg-bg"
                            }`}
                          >
                            <div className="min-w-0 space-y-2.5">
                              {col.length === 0 ? (
                                <p className="py-5 text-center text-[11px] text-[#8E96A4]">
                                  {isColDropHighlight
                                    ? "Suelta el bloque aquí"
                                    : `Columna ${colIdx + 1} · arrastra un bloque o agrega uno`}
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
                                    <div key={itemIdx} className="min-w-0 space-y-1">
                                      {showLeafBefore && (
                                        <div className="h-1 rounded-full bg-[#B8893E]" />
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
                                        className={`min-w-0 rounded-lg border p-2 space-y-1.5 transition ${
                                          isDraggingLeaf
                                            ? "border-[#B8893E] opacity-45"
                                            : canvasMode
                                              ? "border-transparent hover:border-[#E6E0D6] focus-within:border-[#D8CBB8]"
                                              : "border-border bg-bg"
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
                                                className="flex h-6 w-5 cursor-grab items-center justify-center rounded text-[#8E96A4] hover:bg-[#EFE7D9] hover:text-[#1F2340] active:cursor-grabbing"
                                              >
                                                <GripVertical className="h-3.5 w-3.5" />
                                              </button>
                                            )}
                                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8E96A4]">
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
                                                className="flex h-6 w-6 items-center justify-center rounded text-[#8E96A4] hover:bg-[#EFE7D9] hover:text-[#1F2340] disabled:opacity-30"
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
                                                className="flex h-6 w-6 items-center justify-center rounded text-[#8E96A4] hover:bg-[#EFE7D9] hover:text-[#1F2340] disabled:opacity-30"
                                              >
                                                <ArrowDown className="h-3 w-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  removeColumnBlock(idx, colIdx, itemIdx)
                                                }
                                                aria-label="Quitar"
                                                className="flex h-6 w-6 items-center justify-center rounded text-[#8E96A4] hover:text-red-600"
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
                                          defaultAltFallback={defaultAltFallback}
                                          canvasMode={canvasMode}
                                          compact
                                          onChange={(nextLeaf) =>
                                            updateColumnBlock(idx, colIdx, itemIdx, nextLeaf)
                                          }
                                        />
                                      </div>
                                      {showLeafAfter && (
                                        <div className="h-1 rounded-full bg-[#B8893E]" />
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            {!disabled && (
                              <div className="flex flex-wrap gap-1 border-t border-[#E6E0D6]/70 pt-2">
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
                                    className={
                                      canvasMode
                                        ? "inline-flex items-center gap-0.5 rounded border border-[#E6E0D6] bg-white px-2 py-0.5 text-[11px] text-[#5A6B7E] hover:border-[#B8893E] hover:text-[#1F2340]"
                                        : "inline-flex items-center gap-0.5 rounded border border-border bg-bg-subtle/60 px-2 py-0.5 text-[11px] text-fg-muted hover:border-accent hover:text-fg"
                                    }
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
                      defaultAltFallback={defaultAltFallback}
                      canvasMode={canvasMode}
                      onChange={(nextLeaf) => updateAt(idx, nextLeaf)}
                    />
                  )}
                </div>

                {showTopAfter && (
                  <div className="h-1 rounded-full bg-[#B8893E] transition-all" />
                )}
              </div>
            );
          })}

          {hasActiveDrag && (
            <div
              onDragOver={handleDragOverEmptyOrEnd}
              onDrop={handleDropTop}
              className={`rounded-xl border-2 border-dashed py-3 text-center text-xs transition ${
                dropTarget?.kind === "top" && dropTarget.index === blocks.length
                  ? "border-[#B8893E] bg-[#B8893E]/10 font-medium text-[#1F2340]"
                  : "border-[#D8CBB8] text-[#8E96A4]"
              }`}
            >
              Suelta aquí para agregar al final
            </div>
          )}
        </div>
      )}

      {/* Optional built-in bottom toolbar (hidden when parent renders a sticky top toolbar) */}
      {!disabled && !hideToolbar && (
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
