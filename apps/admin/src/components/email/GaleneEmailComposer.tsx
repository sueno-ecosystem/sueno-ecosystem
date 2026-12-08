"use client";

import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  GripVertical,
  Heading,
  Image as ImageIcon,
  List,
  Minus,
  Monitor,
  MousePointerClick,
  Pencil,
  Plus,
  Quote,
  ReceiptText,
  Smartphone,
  Trash2,
  Type,
} from "lucide-react";
import {
  replaceEmailVars,
  type EmailBlock,
  type EmailTemplateVars,
} from "@/lib/email-blocks";

export interface EmailComposerVariable {
  token: string;
  label: string;
}

type BlockKind = EmailBlock["type"];

const PALETTE_ITEMS: Array<{
  type: BlockKind;
  label: string;
  icon: typeof Type;
  receiptOnly?: boolean;
}> = [
  { type: "heading", label: "Título", icon: Heading },
  { type: "paragraph", label: "Párrafo", icon: Type },
  { type: "quote", label: "Cita", icon: Quote },
  { type: "list", label: "Lista", icon: List },
  { type: "image", label: "Imagen", icon: ImageIcon },
  { type: "button", label: "Botón", icon: MousePointerClick },
  { type: "divider", label: "Separador", icon: Minus },
  { type: "receipt", label: "Recibo", icon: ReceiptText, receiptOnly: true },
];

function createDefaultBlock(type: BlockKind): EmailBlock {
  switch (type) {
    case "heading":
      return { type: "heading", text: "Título del correo" };
    case "paragraph":
      return { type: "paragraph", text: "" };
    case "quote":
      return { type: "quote", text: "Noches en calma. Días enteros." };
    case "list":
      return { type: "list", items: ["Primer punto"] };
    case "image":
      return { type: "image", url: "", alt: "", caption: "" };
    case "button":
      return {
        type: "button",
        label: "Ver en Galene",
        url: "https://galenerituals.com",
        style: "midnight",
      };
    case "divider":
      return { type: "divider" };
    case "receipt":
      return {
        type: "receipt",
        title: "Resumen de tu compra",
        showStripeButton: true,
      };
  }
}

export function GaleneEmailComposer({
  subject,
  onSubjectChange,
  blocks,
  onBlocksChange,
  variables = [],
  sampleVars,
  canEdit = true,
  allowReceiptBlock = false,
  subjectPlaceholder = "Asunto del correo…",
  senderName = "Galene",
}: {
  subject: string;
  onSubjectChange: (next: string) => void;
  blocks: EmailBlock[];
  onBlocksChange: (next: EmailBlock[]) => void;
  variables?: EmailComposerVariable[];
  sampleVars?: EmailTemplateVars;
  canEdit?: boolean;
  allowReceiptBlock?: boolean;
  subjectPlaceholder?: string;
  senderName?: string;
}) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [cleanPreview, setCleanPreview] = useState(false);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragPaletteType, setDragPaletteType] = useState<BlockKind | null>(null);
  const [dropTargetIdx, setDropTargetIdx] = useState<number | null>(null);
  const canvasEndRef = useRef<HTMLDivElement | null>(null);

  const previewVars: EmailTemplateVars = sampleVars ?? {
    producto: "Antifaz de Seda",
    variante: "Crema",
    cantidad: 1,
    total: "$149.000 COP",
    referencia: "#A4F91C",
    recibo_stripe: "https://pay.stripe.com/receipts/ejemplo",
    transportadora: "Servientrega",
    guia: "9123456789",
    enlace: "https://galenerituals.com/tienda/antifaz-de-seda",
  };

  const palette = PALETTE_ITEMS.filter((item) => !item.receiptOnly || allowReceiptBlock);
  const isEditing = canEdit && !cleanPreview;

  function insertBlock(type: BlockKind, atIndex?: number) {
    const nextBlock = createDefaultBlock(type);
    const next = [...blocks];
    const target = atIndex !== undefined ? atIndex : next.length;
    next.splice(target, 0, nextBlock);
    onBlocksChange(next);
    setActiveBlockIdx(target);
  }

  function updateBlock(index: number, nextBlock: EmailBlock) {
    const next = [...blocks];
    next[index] = nextBlock;
    onBlocksChange(next);
  }

  function moveBlock(from: number, to: number) {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onBlocksChange(next);
    setActiveBlockIdx(to);
  }

  function removeBlock(index: number) {
    const next = blocks.filter((_, i) => i !== index);
    onBlocksChange(next.length > 0 ? next : [{ type: "paragraph", text: "" }]);
    setActiveBlockIdx(null);
  }

  function insertToken(token: string) {
    if (!canEdit) return;
    const idx =
      activeBlockIdx !== null && activeBlockIdx < blocks.length
        ? activeBlockIdx
        : blocks.findIndex((b) => b.type === "paragraph" || b.type === "heading");

    if (idx === -1) {
      onBlocksChange([...blocks, { type: "paragraph", text: token }]);
      setActiveBlockIdx(blocks.length);
      return;
    }

    const block = blocks[idx];
    if (block.type === "paragraph" || block.type === "heading" || block.type === "quote") {
      const sep = block.text.length > 0 && !block.text.endsWith(" ") ? " " : "";
      updateBlock(idx, { ...block, text: `${block.text}${sep}${token}` });
    } else if (block.type === "button") {
      updateBlock(idx, { ...block, url: token });
    } else if (block.type === "list") {
      const last = Math.max(0, block.items.length - 1);
      const nextItems = [...block.items];
      const cur = nextItems[last] ?? "";
      nextItems[last] = `${cur}${cur && !cur.endsWith(" ") ? " " : ""}${token}`;
      updateBlock(idx, { ...block, items: nextItems });
    }
  }

  function handleCanvasDrop(targetIdx: number) {
    if (dragPaletteType) {
      insertBlock(dragPaletteType, targetIdx);
    } else if (dragIdx !== null && dragIdx !== targetIdx) {
      const adjusted = dragIdx < targetIdx ? targetIdx - 1 : targetIdx;
      moveBlock(dragIdx, adjusted);
    }
    setDragIdx(null);
    setDragPaletteType(null);
    setDropTargetIdx(null);
  }

  const renderedSubject = replaceEmailVars(subject, previewVars);
  const cleanVariant =
    previewVars.variante && previewVars.variante.trim().toLowerCase() !== "default"
      ? previewVars.variante.trim()
      : "";

  return (
    <div className="space-y-4">
      {/* Sticky Top Block Palette & View Controls */}
      <div className="sticky top-2 z-20 space-y-2.5 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3]/95 p-3 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Draggable + Clickable Email-Safe Block Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {isEditing ? (
              palette.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    draggable
                    onDragStart={() => setDragPaletteType(item.type)}
                    onDragEnd={() => {
                      setDragPaletteType(null);
                      setDropTargetIdx(null);
                    }}
                    onClick={() => insertBlock(item.type)}
                    className="inline-flex h-8 cursor-grab items-center gap-1.5 rounded-full border border-[#DDD5C7] bg-white px-3 text-xs font-medium text-[#1F2340] transition hover:border-[#B8893E] hover:bg-[#F4EFE6] active:cursor-grabbing"
                    title={`Agregar o arrastrar bloque: ${item.label}`}
                  >
                    <Icon className="h-3.5 w-3.5 text-[#8A6528]" />
                    <span>+ {item.label}</span>
                  </button>
                );
              })
            ) : (
              <span className="px-2 text-xs font-medium text-[#5A6B7E]">
                Vista limpia del correo (así lo verá tu clienta en Gmail o Apple Mail)
              </span>
            )}
          </div>

          {/* Viewport + Clean Preview Toggles */}
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-[#DDD5C7] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition ${
                  viewport === "desktop"
                    ? "bg-[#161A31] text-[#F6F1E9]"
                    : "text-[#5A6B7E] hover:text-[#1F2340]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Escritorio</span>
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium transition ${
                  viewport === "mobile"
                    ? "bg-[#161A31] text-[#F6F1E9]"
                    : "text-[#5A6B7E] hover:text-[#1F2340]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Móvil</span>
              </button>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={() => setCleanPreview((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  cleanPreview
                    ? "border-[#161A31] bg-[#161A31] text-[#E9CD92]"
                    : "border-[#DDD5C7] bg-white text-[#1F2340] hover:border-[#B8893E]"
                }`}
              >
                {cleanPreview ? (
                  <>
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Seguir editando</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Vista limpia</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Variable pills row */}
        {isEditing && variables.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EAE2D3] pt-2">
            <span className="text-[11px] font-medium text-[#5A6B7E]">Datos automáticos:</span>
            {variables.map((v) => (
              <button
                key={v.token}
                type="button"
                onClick={() => insertToken(v.token)}
                className="rounded-full border border-[#E6D9C2] bg-[#F4EFE6] px-2.5 py-0.5 text-[11px] font-medium text-[#1F2340] transition hover:border-[#B8893E]"
              >
                + {v.label}{" "}
                <span className="font-mono text-[10px] text-[#8A6528]">{v.token}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Email Canvas */}
      <div className="rounded-2xl border border-[#E6D9C2] bg-[#F4EFE6] p-4 sm:p-7">
        {/* Email Client Subject Bar */}
        <div
          className={`mx-auto mb-4 rounded-xl border border-[#E6E0D6] bg-white px-4 py-3 shadow-xs transition-all ${
            viewport === "mobile" ? "max-w-[380px]" : "max-w-[580px]"
          }`}
        >
          <div className="flex items-center gap-2 text-[11px] text-[#5A6B7E]">
            <span className="font-semibold uppercase tracking-[0.14em] text-[#8A6528]">De:</span>
            <span>{senderName.trim() || "Galene"} &lt;hola@galenerituals.com&gt;</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A6528]">
              Asunto:
            </span>
            {isEditing ? (
              <input
                type="text"
                maxLength={200}
                value={subject}
                onChange={(e) => onSubjectChange(e.target.value)}
                placeholder={subjectPlaceholder}
                className="w-full border-b border-transparent bg-transparent text-sm font-semibold text-[#1F2340] placeholder:text-[#9AA3B8] focus:border-[#B8893E] focus:outline-none"
              />
            ) : (
              <p className="text-sm font-semibold text-[#1F2340]">{renderedSubject}</p>
            )}
          </div>
        </div>

        {/* Authentic Galene Email Frame (single-column, email-safe) */}
        <div
          className={`mx-auto overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#FBF8F3] text-[#1F2340] shadow-md transition-all ${
            viewport === "mobile" ? "max-w-[380px]" : "max-w-[580px]"
          }`}
        >
          {/* Midnight Galene Header */}
          <div className="bg-[#161A31] px-6 py-6 text-center">
            <div className="text-xs font-semibold tracking-[0.32em] text-[#E9CD92]">GALENE</div>
            <div className="mt-1.5 font-serif text-xs tracking-wide text-[#C9CFD6]">
              La casa del descanso femenino
            </div>
          </div>

          {/* Email Body Blocks */}
          <div className="space-y-3 px-5 py-7 sm:px-7">
            {blocks.map((block, idx) => {
              const isSelected = isEditing && activeBlockIdx === idx;
              return (
                <div
                  key={idx}
                  onDragOver={(e) => {
                    if (!isEditing) return;
                    e.preventDefault();
                    setDropTargetIdx(idx);
                  }}
                  onDrop={(e) => {
                    if (!isEditing) return;
                    e.preventDefault();
                    handleCanvasDrop(idx);
                  }}
                  onClick={() => isEditing && setActiveBlockIdx(idx)}
                  className={`group relative rounded-xl transition ${
                    isEditing
                      ? isSelected
                        ? "border border-[#B8893E]/70 bg-white/80 p-3 shadow-xs"
                        : "border border-transparent p-2 hover:border-[#DDD5C7] hover:bg-white/50"
                      : ""
                  } ${dropTargetIdx === idx ? "ring-2 ring-[#B8893E]" : ""}`}
                >
                  {/* Floating Block Controls */}
                  {isEditing && (
                    <div
                      className={`mb-2 flex items-center justify-between gap-2 text-[11px] text-[#5A6B7E] ${
                        isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      } transition`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          draggable
                          onDragStart={() => setDragIdx(idx)}
                          onDragEnd={() => {
                            setDragIdx(null);
                            setDropTargetIdx(null);
                          }}
                          className="cursor-grab text-[#8A6528] active:cursor-grabbing"
                          title="Arrastrar bloque"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-semibold uppercase tracking-[0.14em] text-[#8A6528]">
                          {PALETTE_ITEMS.find((p) => p.type === block.type)?.label ?? block.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(idx, idx - 1);
                          }}
                          className="rounded p-1 hover:bg-[#F4EFE6] disabled:opacity-30"
                          title="Subir"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === blocks.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBlock(idx, idx + 1);
                          }}
                          className="rounded p-1 hover:bg-[#F4EFE6] disabled:opacity-30"
                          title="Bajar"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBlock(idx);
                          }}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                          title="Eliminar bloque"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Block Content */}
                  {block.type === "heading" &&
                    (isEditing ? (
                      <input
                        type="text"
                        maxLength={240}
                        value={block.text}
                        onFocus={() => setActiveBlockIdx(idx)}
                        onChange={(e) => updateBlock(idx, { ...block, text: e.target.value })}
                        placeholder="Escribe un título…"
                        className="w-full bg-transparent font-serif text-2xl font-medium leading-snug text-[#1F2340] placeholder:text-[#9AA3B8] focus:outline-none"
                      />
                    ) : (
                      <h2 className="font-serif text-2xl font-medium leading-snug text-[#1F2340]">
                        {replaceEmailVars(block.text, previewVars)}
                      </h2>
                    ))}

                  {block.type === "paragraph" &&
                    (isEditing ? (
                      <textarea
                        rows={Math.max(2, Math.min(8, block.text.split("\n").length + 1))}
                        maxLength={3000}
                        value={block.text}
                        onFocus={() => setActiveBlockIdx(idx)}
                        onChange={(e) => updateBlock(idx, { ...block, text: e.target.value })}
                        placeholder="Escribe el párrafo aquí…"
                        className="w-full resize-y bg-transparent text-[15px] leading-relaxed text-[#2B3050] placeholder:text-[#9AA3B8] focus:outline-none"
                      />
                    ) : (
                      <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#2B3050]">
                        {replaceEmailVars(block.text, previewVars)}
                      </p>
                    ))}

                  {block.type === "quote" &&
                    (isEditing ? (
                      <div className="rounded-r-xl border-l-[3px] border-[#B8893E] bg-[#F4EFE6] px-4 py-3">
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={block.text}
                          onFocus={() => setActiveBlockIdx(idx)}
                          onChange={(e) => updateBlock(idx, { ...block, text: e.target.value })}
                          placeholder="Cita o nota destacada…"
                          className="w-full resize-none bg-transparent font-serif text-base italic leading-relaxed text-[#1F2340] placeholder:text-[#9AA3B8] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <blockquote className="rounded-r-xl border-l-[3px] border-[#B8893E] bg-[#F4EFE6] px-5 py-4 font-serif text-base italic leading-relaxed text-[#1F2340]">
                        {replaceEmailVars(block.text, previewVars)}
                      </blockquote>
                    ))}

                  {block.type === "list" &&
                    (isEditing ? (
                      <div className="space-y-2">
                        {block.items.map((item, itemIdx) => (
                          <div key={itemIdx} className="flex items-center gap-2">
                            <span className="text-[#B8893E]">•</span>
                            <input
                              type="text"
                              maxLength={400}
                              value={item}
                              onFocus={() => setActiveBlockIdx(idx)}
                              onChange={(e) => {
                                const nextItems = [...block.items];
                                nextItems[itemIdx] = e.target.value;
                                updateBlock(idx, { ...block, items: nextItems });
                              }}
                              placeholder="Elemento de la lista…"
                              className="w-full rounded-md border border-[#E6E0D6] bg-white px-2.5 py-1.5 text-sm text-[#2B3050] focus:border-[#B8893E] focus:outline-none"
                            />
                            {block.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateBlock(idx, {
                                    ...block,
                                    items: block.items.filter((_, i) => i !== itemIdx),
                                  })
                                }
                                className="text-xs text-[#5A6B7E] hover:text-red-600"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(idx, { ...block, items: [...block.items, ""] })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#8A6528] hover:underline"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Agregar punto</span>
                        </button>
                      </div>
                    ) : (
                      <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-[#2B3050]">
                        {block.items
                          .map((i) => replaceEmailVars(i, previewVars).trim())
                          .filter(Boolean)
                          .map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                      </ul>
                    ))}

                  {block.type === "image" &&
                    (isEditing ? (
                      <div className="space-y-2">
                        {block.url.trim() && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={block.url}
                            alt={block.alt || "Vista previa"}
                            className="max-h-64 w-full rounded-xl border border-[#E6E0D6] object-cover"
                          />
                        )}
                        <input
                          type="url"
                          maxLength={1000}
                          value={block.url}
                          onChange={(e) => updateBlock(idx, { ...block, url: e.target.value })}
                          placeholder="URL de la imagen (https://…)"
                          className="h-9 w-full rounded-lg border border-[#E6E0D6] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                        />
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={300}
                            value={block.alt}
                            onChange={(e) => updateBlock(idx, { ...block, alt: e.target.value })}
                            placeholder="Texto alternativo (SEO / accesibilidad)"
                            className="h-8 rounded-lg border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                          />
                          <input
                            type="text"
                            maxLength={300}
                            value={block.caption ?? ""}
                            onChange={(e) =>
                              updateBlock(idx, { ...block, caption: e.target.value })
                            }
                            placeholder="Pie de foto (opcional)"
                            className="h-8 rounded-lg border border-[#E6E0D6] bg-white px-2.5 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : block.url.trim() ? (
                      <figure className="space-y-2 text-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={replaceEmailVars(block.url, previewVars)}
                          alt={replaceEmailVars(block.alt || "", previewVars)}
                          className="w-full rounded-xl border border-[#E6E0D6] object-cover"
                        />
                        {block.caption?.trim() && (
                          <figcaption className="text-xs text-[#5A6B7E]">
                            {replaceEmailVars(block.caption, previewVars)}
                          </figcaption>
                        )}
                      </figure>
                    ) : null)}

                  {block.type === "button" &&
                    (isEditing ? (
                      <div className="space-y-2.5">
                        <div className="flex justify-center py-1">
                          <span
                            className={`inline-flex items-center rounded-full px-6 py-2.5 text-sm font-semibold ${
                              block.style === "gold"
                                ? "bg-[#B8893E] text-[#161A31]"
                                : "bg-[#161A31] text-[#F6F1E9]"
                            }`}
                          >
                            {block.label || "Botón"}
                          </span>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={block.label}
                            onChange={(e) => updateBlock(idx, { ...block, label: e.target.value })}
                            placeholder="Texto del botón"
                            className="h-9 rounded-lg border border-[#E6E0D6] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                          />
                          <input
                            type="text"
                            maxLength={1000}
                            value={block.url}
                            onChange={(e) => updateBlock(idx, { ...block, url: e.target.value })}
                            placeholder="Enlace o {enlace}"
                            className="h-9 rounded-lg border border-[#E6E0D6] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[#5A6B7E]">
                          <span>Estilo:</span>
                          <button
                            type="button"
                            onClick={() => updateBlock(idx, { ...block, style: "midnight" })}
                            className={`rounded-full px-2.5 py-0.5 font-medium ${
                              block.style !== "gold"
                                ? "bg-[#161A31] text-[#F6F1E9]"
                                : "border border-[#DDD5C7] bg-white text-[#1F2340]"
                            }`}
                          >
                            Noche
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBlock(idx, { ...block, style: "gold" })}
                            className={`rounded-full px-2.5 py-0.5 font-medium ${
                              block.style === "gold"
                                ? "bg-[#B8893E] text-[#161A31]"
                                : "border border-[#DDD5C7] bg-white text-[#1F2340]"
                            }`}
                          >
                            Dorado
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="py-2 text-center">
                        <span
                          className={`inline-flex items-center rounded-full px-7 py-3 text-sm font-semibold ${
                            block.style === "gold"
                              ? "bg-[#B8893E] text-[#161A31]"
                              : "bg-[#161A31] text-[#F6F1E9]"
                          }`}
                        >
                          {replaceEmailVars(block.label, previewVars)}
                        </span>
                      </div>
                    ))}

                  {block.type === "divider" && (
                    <hr className="my-2 border-t border-[#E6D9C2]" />
                  )}

                  {block.type === "receipt" && (
                    <div className="overflow-hidden rounded-2xl border border-[#E6D9C2] bg-white">
                      <div className="flex items-center justify-between border-b border-[#E6D9C2] bg-[#F4EFE6] px-4 py-3">
                        {isEditing ? (
                          <input
                            type="text"
                            maxLength={120}
                            value={block.title ?? "Resumen de tu compra"}
                            onChange={(e) => updateBlock(idx, { ...block, title: e.target.value })}
                            className="w-full bg-transparent text-[11px] font-bold uppercase tracking-[0.2em] text-[#8A6528] focus:outline-none"
                          />
                        ) : (
                          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8A6528]">
                            {block.title?.trim() || "Resumen de tu compra"}
                          </span>
                        )}
                      </div>
                      <div className="space-y-2.5 px-4 py-4 text-xs">
                        <div className="flex items-center justify-between border-b border-[#EFE7D9] pb-2">
                          <span className="text-[#5A6B7E]">Producto</span>
                          <span className="font-semibold text-[#1F2340]">
                            {previewVars.producto}
                          </span>
                        </div>
                        {cleanVariant && (
                          <div className="flex items-center justify-between border-b border-[#EFE7D9] pb-2">
                            <span className="text-[#5A6B7E]">Variante</span>
                            <span className="font-semibold text-[#1F2340]">{cleanVariant}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between border-b border-[#EFE7D9] pb-2">
                          <span className="text-[#5A6B7E]">Cantidad</span>
                          <span className="font-semibold text-[#1F2340]">
                            {previewVars.cantidad ?? 1}
                          </span>
                        </div>
                        {previewVars.referencia && (
                          <div className="flex items-center justify-between border-b border-[#EFE7D9] pb-2">
                            <span className="text-[#5A6B7E]">Referencia</span>
                            <span className="font-mono font-semibold text-[#1F2340]">
                              {previewVars.referencia}
                            </span>
                          </div>
                        )}
                        <div className="flex items-baseline justify-between pt-1">
                          <span className="font-semibold text-[#1F2340]">Total pagado</span>
                          <span className="font-serif text-xl font-semibold text-[#1F2340]">
                            {previewVars.total}
                          </span>
                        </div>

                        {block.showStripeButton !== false && (
                          <div className="pt-2 text-center">
                            <span className="inline-flex items-center rounded-full border border-[#D8C5A0] bg-[#FBF8F3] px-4 py-2 text-[11px] font-semibold text-[#1F2340]">
                              Ver recibo oficial de Stripe ↗
                            </span>
                          </div>
                        )}

                        {isEditing && (
                          <label className="mt-2 flex items-center gap-2 border-t border-[#EFE7D9] pt-2.5 text-[11px] text-[#5A6B7E]">
                            <input
                              type="checkbox"
                              checked={block.showStripeButton !== false}
                              onChange={(e) =>
                                updateBlock(idx, {
                                  ...block,
                                  showStripeButton: e.target.checked,
                                })
                              }
                            />
                            <span>Incluir botón al recibo oficial de Stripe (PDF descargable)</span>
                          </label>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Drop zone at the bottom of the email canvas */}
            {isEditing && (
              <div
                ref={canvasEndRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetIdx(blocks.length);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleCanvasDrop(blocks.length);
                }}
                className={`rounded-xl border border-dashed py-3 text-center text-[11px] transition ${
                  dropTargetIdx === blocks.length
                    ? "border-[#B8893E] bg-[#B8893E]/10 text-[#8A6528]"
                    : "border-[#DDD5C7] text-[#8E98A8]"
                }`}
              >
                Arrastra un bloque aquí o haz clic arriba para añadirlo
              </div>
            )}
          </div>

          {/* Galene Footer */}
          <div className="border-t border-[#E6E0D6] bg-[#F4EFE6] px-6 py-4 text-center text-[11px] leading-relaxed text-[#5A6B7E]">
            Galene · Noches en calma. Días enteros.
            <br />
            <span className="font-semibold text-[#8A6528]">galenerituals.com</span>
          </div>
        </div>
      </div>
    </div>
  );
}
