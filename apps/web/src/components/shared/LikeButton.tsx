"use client";

import { useState } from "react";

export function LikeButton({
  postId,
  initialCount,
  initialLiked,
  canLike,
  demoOnly = false,
}: {
  postId: string;
  initialCount: number;
  initialLiked: boolean;
  canLike: boolean;
  demoOnly?: boolean;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function toggle() {
    if (busy) return;
    if (!canLike) {
      setNote("Solo para miembros");
      return;
    }

    const nextLiked = !liked;
    const prevLiked = liked;
    const prevCount = count;

    // Optimistic update
    setLiked(nextLiked);
    setCount(Math.max(0, prevCount + (nextLiked ? 1 : -1)));
    setNote(null);

    if (demoOnly) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/like`, {
        method: nextLiked ? "POST" : "DELETE",
      });
      const data = (await res.json()) as {
        liked?: boolean;
        likesCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setLiked(prevLiked);
        setCount(prevCount);
        setNote(data.error ?? "Intenta de nuevo");
        return;
      }
      if (typeof data.liked === "boolean") setLiked(data.liked);
      if (typeof data.likesCount === "number") setCount(data.likesCount);
    } catch {
      setLiked(prevLiked);
      setCount(prevCount);
      setNote("Error de red");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-pressed={liked}
        aria-label={liked ? "Quitar me gusta" : "Me gusta"}
        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[13px] transition ${
          liked ? "text-[#B8893E]" : "text-[#1F2340] hover:text-[#B8893E]"
        }`}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill={liked ? "#B8893E" : "none"}
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M12 20.5 4.9 13.8a4.8 4.8 0 0 1 0-6.8 4.6 4.6 0 0 1 6.6 0L12 7.6l.5-.6a4.6 4.6 0 0 1 6.6 0 4.8 4.8 0 0 1 0 6.8L12 20.5Z" />
        </svg>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{count}</span>
      </button>
      {note ? <span className="text-[11px] text-[#5A6B7E]">{note}</span> : null}
    </span>
  );
}
