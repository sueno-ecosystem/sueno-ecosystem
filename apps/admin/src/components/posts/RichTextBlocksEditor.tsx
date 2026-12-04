"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

export type RichTextBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; items: string[] }
  | { type: "link"; label: string; href: string };

export function parseBlocks(raw: unknown): RichTextBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: RichTextBlock[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const b = item as Record<string, unknown>;
    if (b.type === "paragraph" && typeof b.text === "string") {
      out.push({ type: "paragraph", text: b.text });
    } else if (b.type === "heading" && typeof b.text === "string") {
      out.push({ type: "heading", level: b.level === 3 ? 3 : 2, text: b.text });
    } else if (b.type === "quote" && typeof b.text === "string") {
      out.push({ type: "quote", text: b.text });
    } else if (b.type === "list" && Array.isArray(b.items)) {
      out.push({ type: "list", items: b.items.map((x) => String(x)) });
    } else if (b.type === "link" && typeof b.label === "string" && typeof b.href === "string") {
      out.push({ type: "link", label: b.label, href: b.href });
    }
  }
  return out;
}

export function RichTextBlocksEditor({
  blocks,
  disabled = false,
  onChange,
}: {
  blocks: RichTextBlock[];
  disabled?: boolean;
  onChange: (next: RichTextBlock[]) => void;
}) {
  function updateAt(index: number, nextBlock: RichTextBlock) {
    const next = [...blocks];
    next[index] = nextBlock;
    onChange(next);
  }

  function removeAt(index: number) {
    onChange(blocks.filter((_, i) => i !== index));
  }

  function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  function addBlock(type: RichTextBlock["type"]) {
    if (type === "paragraph") onChange([...blocks, { type: "paragraph", text: "" }]);
    else if (type === "heading") onChange([...blocks, { type: "heading", level: 2, text: "" }]);
    else if (type === "quote") onChange([...blocks, { type: "quote", text: "" }]);
    else if (type === "list") onChange([...blocks, { type: "list", items: [""] }]);
    else if (type === "link") onChange([...blocks, { type: "link", label: "", href: "https://" }]);
  }

  return (
    <div className="space-y-3">
      {blocks.length === 0 ? (
        <p className="rounded-md border border-dashed border-border bg-bg p-4 text-xs text-fg-muted">
          No content blocks yet. Add a paragraph, heading, quote, list, or link below.
        </p>
      ) : (
        <div className="space-y-3">
          {blocks.map((block, idx) => (
            <div key={idx} className="rounded-md border border-border bg-bg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase text-fg-muted">
                  {block.type === "heading" ? `Heading H${block.level}` : block.type}
                </span>
                {!disabled && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      aria-label="Move block up"
                      className="flex h-10 w-10 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <ArrowUp className="h-4 w-4 sm:h-3 sm:w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => move(idx, 1)}
                      aria-label="Move block down"
                      className="flex h-10 w-10 items-center justify-center rounded border border-border text-fg-muted hover:text-fg disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <ArrowDown className="h-4 w-4 sm:h-3 sm:w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeAt(idx)}
                      aria-label="Remove block"
                      className="flex h-10 w-10 items-center justify-center rounded border border-border text-fg-muted hover:text-red-500 sm:h-7 sm:w-7"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3 sm:w-3" />
                    </button>
                  </div>
                )}
              </div>

              {block.type === "paragraph" && (
                <textarea
                  rows={3}
                  disabled={disabled}
                  value={block.text}
                  onChange={(e) => updateAt(idx, { type: "paragraph", text: e.target.value })}
                  placeholder="Write paragraph text…"
                  className="w-full rounded border border-border bg-bg-subtle px-3 py-2 text-sm text-fg disabled:opacity-60"
                />
              )}

              {block.type === "heading" && (
                <div className="flex gap-2">
                  <select
                    disabled={disabled}
                    value={block.level}
                    onChange={(e) =>
                      updateAt(idx, {
                        type: "heading",
                        level: Number(e.target.value) === 3 ? 3 : 2,
                        text: block.text,
                      })
                    }
                    className="h-9 rounded border border-border bg-bg-subtle px-2 text-xs text-fg"
                  >
                    <option value={2}>H2</option>
                    <option value={3}>H3</option>
                  </select>
                  <input
                    disabled={disabled}
                    value={block.text}
                    onChange={(e) =>
                      updateAt(idx, { type: "heading", level: block.level, text: e.target.value })
                    }
                    placeholder="Section heading…"
                    className="h-9 flex-1 rounded border border-border bg-bg-subtle px-3 text-sm font-medium text-fg disabled:opacity-60"
                  />
                </div>
              )}

              {block.type === "quote" && (
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={block.text}
                  onChange={(e) => updateAt(idx, { type: "quote", text: e.target.value })}
                  placeholder="Pull quote or clinical note…"
                  className="w-full rounded border-l-2 border-accent bg-bg-subtle px-3 py-2 text-sm italic text-fg disabled:opacity-60"
                />
              )}

              {block.type === "list" && (
                <textarea
                  rows={3}
                  disabled={disabled}
                  value={block.items.join("\n")}
                  onChange={(e) =>
                    updateAt(idx, {
                      type: "list",
                      items: e.target.value.split("\n"),
                    })
                  }
                  placeholder="One bullet item per line…"
                  className="w-full rounded border border-border bg-bg-subtle px-3 py-2 text-sm text-fg disabled:opacity-60"
                />
              )}

              {block.type === "link" && (
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    disabled={disabled}
                    value={block.label}
                    onChange={(e) =>
                      updateAt(idx, { type: "link", label: e.target.value, href: block.href })
                    }
                    placeholder="Link label"
                    className="h-9 rounded border border-border bg-bg-subtle px-3 text-xs text-fg disabled:opacity-60"
                  />
                  <input
                    disabled={disabled}
                    value={block.href}
                    onChange={(e) =>
                      updateAt(idx, { type: "link", label: block.label, href: e.target.value })
                    }
                    placeholder="https://..."
                    className="h-9 rounded border border-border bg-bg-subtle px-3 font-mono text-xs text-fg disabled:opacity-60"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!disabled && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(["paragraph", "heading", "quote", "list", "link"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => addBlock(t)}
              className="inline-flex items-center gap-1 rounded border border-border bg-bg px-2.5 py-1 text-xs capitalize text-fg-muted hover:border-accent hover:text-fg"
            >
              <Plus className="h-3 w-3" />
              <span>{t}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
