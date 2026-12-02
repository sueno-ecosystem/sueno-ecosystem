function isSafeHref(href: string): boolean {
  try {
    const u = new URL(href, "https://galenerituals.com");
    return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
  } catch {
    return false;
  }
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

        if (block.type === "paragraph" && typeof block.text === "string" && block.text.trim()) {
          return (
            <p key={idx} className="whitespace-pre-line">
              {block.text}
            </p>
          );
        }

        if (block.type === "heading" && typeof block.text === "string" && block.text.trim()) {
          if (block.level === 3) {
            return (
              <h3 key={idx} className="ma-serif pt-3 text-[24px] leading-[1.2] text-[#1F2340]">
                {block.text}
              </h3>
            );
          }
          return (
            <h2 key={idx} className="ma-serif pt-4 text-[30px] leading-[1.2] text-[#1F2340]">
              {block.text}
            </h2>
          );
        }

        if (block.type === "quote" && typeof block.text === "string" && block.text.trim()) {
          return (
            <blockquote
              key={idx}
              className="rounded-2xl border border-[#E6D9C2] bg-[#F3EBDD] px-6 py-4 text-[16px] italic text-[#5A6B7E]"
            >
              {block.text}
            </blockquote>
          );
        }

        if (block.type === "list" && Array.isArray(block.items)) {
          const items = block.items
            .map((x) => String(x).trim())
            .filter(Boolean);
          if (items.length === 0) return null;
          return (
            <ul key={idx} className="list-disc space-y-2 pl-6">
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
            <p key={idx}>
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

        return null;
      })}
    </div>
  );
}
