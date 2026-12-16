import { publicMediaUrl } from "@/lib/store";

import { DEFAULT_SITE_URL } from "@/lib/site";

function isSafeHref(href: string): boolean {
  try {
    const u = new URL(href, DEFAULT_SITE_URL);
    return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
  } catch {
    return false;
  }
}

function isSafePostImageKey(key: string): boolean {
  return (
    !key.includes("..") &&
    /^posts\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|gif|heic)$/i.test(key)
  );
}

function columnsGridClass(layout: unknown, colCount: number): string {
  if (layout === "60-40") return "md:grid-cols-[3fr_2fr]";
  if (layout === "40-60") return "md:grid-cols-[2fr_3fr]";
  if (layout === "3-col" || colCount === 3) return "md:grid-cols-3";
  return "md:grid-cols-2";
}

function renderLeafBlock(raw: unknown, key: string | number) {
  if (!raw || typeof raw !== "object") return null;
  const block = raw as Record<string, unknown>;

  if (block.type === "paragraph" && typeof block.text === "string" && block.text.trim()) {
    return (
      <p key={key} className="whitespace-pre-line break-words [overflow-wrap:anywhere]">
        {block.text}
      </p>
    );
  }

  if (block.type === "heading" && typeof block.text === "string" && block.text.trim()) {
    if (block.level === 3) {
      return (
        <h3 key={key} className="ma-serif break-words pt-3 text-[24px] leading-[1.2] text-[#1F2340]">
          {block.text}
        </h3>
      );
    }
    return (
      <h2 key={key} className="ma-serif break-words pt-4 text-[30px] leading-[1.2] text-[#1F2340]">
        {block.text}
      </h2>
    );
  }

  if (block.type === "quote" && typeof block.text === "string" && block.text.trim()) {
    return (
      <blockquote
        key={key}
        className="break-words [overflow-wrap:anywhere] rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-[16px] italic text-[#5A6B7E]"
      >
        {block.text}
      </blockquote>
    );
  }

  if (block.type === "list" && Array.isArray(block.items)) {
    const items = block.items.map((x) => String(x).trim()).filter(Boolean);
    if (items.length === 0) return null;
    return (
      <ul key={key} className="list-disc space-y-2 pl-6">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    );
  }

  if (
    block.type === "link" &&
    typeof block.label === "string" &&
    typeof block.href === "string" &&
    isSafeHref(block.href)
  ) {
    return (
      <p key={key}>
        <a
          href={block.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[#B8893E] underline-offset-4 hover:text-[#1F2340]"
        >
          {block.label}
        </a>
      </p>
    );
  }

  if (block.type === "image" && typeof block.key === "string" && isSafePostImageKey(block.key)) {
    const src = publicMediaUrl(block.key);
    if (!src) return null;
    const alt =
      typeof block.alt === "string" && block.alt.trim()
        ? block.alt.trim()
        : typeof block.caption === "string"
          ? block.caption.trim()
          : "";
    const caption =
      typeof block.caption === "string" && block.caption.trim() ? block.caption.trim() : null;
    return (
      <figure key={key} className="space-y-2">
        <div className="overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} loading="lazy" className="w-full object-cover" />
        </div>
        {caption && (
          <figcaption className="text-[13px] leading-relaxed text-[#5A6B7E]">
            {caption}
          </figcaption>
        )}
      </figure>
    );
  }

  return null;
}

export function RichTextRenderer({ body }: { body: unknown }) {
  if (!Array.isArray(body) || body.length === 0) {
    return null;
  }

  return (
    <div className="space-y-5 text-[18px] leading-[1.75] text-[#2B3050]">
      {body.map((raw, idx) => {
        if (!raw || typeof raw !== "object") return null;
        const block = raw as Record<string, unknown>;

        if (block.type === "columns" && Array.isArray(block.columns)) {
          const cols = block.columns.slice(0, 3);
          if (cols.length < 2) return null;
          return (
            <div
              key={idx}
              className={`grid items-start gap-6 ${columnsGridClass(block.layout, cols.length)}`}
            >
              {cols.map((col, ci) => (
                <div key={ci} className="min-w-0 space-y-4">
                  {Array.isArray(col)
                    ? col.map((leaf, li) => renderLeafBlock(leaf, `${idx}-${ci}-${li}`))
                    : null}
                </div>
              ))}
            </div>
          );
        }

        return renderLeafBlock(raw, idx);
      })}
    </div>
  );
}
