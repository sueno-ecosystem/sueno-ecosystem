"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FilterDropdown } from "@/components/shared/FilterDropdown";

interface PublicComment {
  id: string;
  post_id: string;
  parent_id: string | null;
  body: string;
  is_official_reply: boolean;
  is_mine: boolean;
  author_first_name: string;
  created_at: string;
}

function formatRelative(iso: string): string {
  const diffMin = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `hace ${diffH} h`;
  const diffD = Math.round(diffH / 24);
  return `hace ${diffD} d`;
}

export function PostComments({
  postId,
  isMember,
  membershipEnabled = false,
  firstName,
  commentsEnabled,
}: {
  postId: string;
  isMember: boolean;
  membershipEnabled?: boolean;
  firstName: string | null;
  commentsEnabled: boolean;
}) {
  const [comments, setComments] = useState<PublicComment[]>([]);
  const [loading, setLoading] = useState(isMember);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<PublicComment | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [sortOrder, setSortOrder] = useState<"recent" | "oldest">("recent");

  useEffect(() => {
    if (!isMember) return;
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments?limit=50`, {
          cache: "no-store",
        });
        if (!active) return;
        if (!res.ok) {
          setLoading(false);
          return;
        }
        const data = (await res.json()) as { comments?: PublicComment[] };
        const rows = data.comments ?? [];
        setComments(rows);
        setHasMore(rows.length === 50);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [postId, isMember]);

  async function reloadComments() {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments?limit=50`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { comments?: PublicComment[] };
      const rows = data.comments ?? [];
      setComments(rows);
      setHasMore(rows.length === 50);
    }
  }

  async function loadMore() {
    const last = comments[comments.length - 1];
    if (!last) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments?limit=50&before=${encodeURIComponent(last.created_at)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { comments?: PublicComment[] };
        const rows = data.comments ?? [];
        setComments((prev) => [...prev, ...rows]);
        setHasMore(rows.length === 50);
      }
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const parentId = replyTo ? (replyTo.parent_id ?? replyTo.id) : null;
      const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim(), ...(parentId ? { parentId } : {}) }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback(data.error ?? "No pudimos publicar tu comentario.");
        return;
      }
      setBody("");
      setReplyTo(null);
      await reloadComments();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setFeedback(null);
    const res = await fetch(`/api/comments/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== id));
    } else {
      setFeedback("No pudimos eliminar el comentario.");
    }
  }

  async function handleReport(commentId: string) {
    if (!reportReason.trim()) return;
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reportReason.trim() }),
    });
    if (res.ok) {
      setReportingId(null);
      setReportReason("");
      setFeedback("Reporte enviado. Lo revisaremos pronto.");
    } else {
      setFeedback("No pudimos enviar el reporte.");
    }
  }

  if (!isMember) {
    return (
      <section id="comentarios" className="mt-14 border-t border-[#E6E0D6] pt-10">
        <div className="ma-card text-center">
          {membershipEnabled ? (
            <>
              <p className="ma-cap text-[#5A6B7E]">Conversación de miembros</p>
              <h2 className="ma-serif mt-2 text-[30px] text-[#1F2340]">
                Los comentarios son un espacio privado
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#5A6B7E]">
                Solo las miembros activas pueden leer y participar en la conversación. Tu nombre de
                pila es lo único visible.
              </p>
              <div className="mt-6">
                <Link href="/#founding" className="ma-btn-day">
                  Conocer la membresía
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="ma-cap text-[#5A6B7E]">Comunidad</p>
              <h2 className="ma-serif mt-2 text-[30px] text-[#1F2340]">
                Crea tu cuenta gratis para comentar
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#5A6B7E]">
                Solo tu nombre de pila es visible en la conversación. Nunca mostramos tu correo.
              </p>
              <div className="mt-6">
                <Link href="/join" className="ma-btn-day">
                  Crea tu cuenta gratis para comentar
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  // Group 1-level replies under root comments
  const rawRoots = comments.filter((c) => !c.parent_id);
  const roots =
    sortOrder === "oldest"
      ? [...rawRoots].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )
      : rawRoots;
  const repliesByParent = new Map<string, PublicComment[]>();
  for (const c of comments) {
    if (!c.parent_id) continue;
    const arr = repliesByParent.get(c.parent_id) ?? [];
    arr.push(c);
    repliesByParent.set(c.parent_id, arr);
  }

  const displayName = firstName || "Miembro";

  return (
    <section id="comentarios" className="mt-14 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="ma-serif m-0 text-[32px] text-[#1F2340]">
          {comments.length} {comments.length === 1 ? "comentario" : "comentarios"}
        </h2>
        <FilterDropdown
          title="Ordenar"
          value={sortOrder}
          defaultValue="recent"
          align="right"
          onChange={(v) => setSortOrder(v as "recent" | "oldest")}
          options={[
            { value: "recent", label: "Más recientes" },
            { value: "oldest", label: "Más antiguos" },
          ]}
        />
      </div>

      {!commentsEnabled ? (
        <div className="mt-5 rounded-2xl border border-[#E6E0D6] bg-[#F3EBDD] px-5 py-4 text-sm text-[#5A6B7E]">
          Los comentarios están pausados temporalmente. Puedes seguir leyendo las respuestas.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-[40px_1fr] gap-3.5"
        >
          <span className="ma-av h-10 w-10" aria-hidden="true">
            {displayName[0]?.toUpperCase() || "M"}
          </span>
          <div>
            <label className="block">
              <span className="ma-meta mb-1.5 block">
                Escribe como <strong className="font-medium text-[#1F2340]">{displayName}</strong> ·
                solo tu nombre de pila es visible
              </span>
              {replyTo && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-[#EFE9DE] px-3 py-1.5 text-xs text-[#5A6B7E]">
                  <span>Respondiendo a {replyTo.author_first_name}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="underline"
                  >
                    Cancelar
                  </button>
                </div>
              )}
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={1000}
                placeholder="Cuéntanos cómo te va con esto. Sin consejos médicos ni enlaces, por favor."
                className="ma-textarea"
              />
            </label>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="ma-meta">{body.length} / 1.000</span>
              <button
                type="submit"
                disabled={submitting || !body.trim()}
                className="ma-btn-day"
              >
                {submitting ? "Publicando…" : "Publicar"}
              </button>
            </div>
          </div>
        </form>
      )}

      {feedback && (
        <p className="mt-4 rounded-xl border border-[#E6E0D6] bg-white px-4 py-2.5 text-sm text-[#5A6B7E]">
          {feedback}
        </p>
      )}

      <div className="mt-7">
        {loading ? (
          <p className="ma-meta">Cargando conversación…</p>
        ) : roots.length === 0 ? (
          <p className="ma-meta">Aún no hay comentarios. Puedes iniciar la conversación.</p>
        ) : (
          roots.map((c) => {
            const replies = (repliesByParent.get(c.id) ?? []).reverse();
            return (
              <div
                key={c.id}
                className={`ma-cm ${c.is_official_reply ? "ma-cm-her" : ""}`}
              >
                <span className="ma-av h-10 w-10" aria-hidden="true">
                  {c.is_official_reply ? "G" : c.author_first_name[0]?.toUpperCase() || "M"}
                </span>
                <div>
                  <p className="m-0 text-sm font-medium text-[#1F2340]">
                    {c.author_first_name}
                    {c.is_official_reply && (
                      <span className="ma-badge ma-b-gal ml-2 text-[10px]">Galene</span>
                    )}
                    <span className="ma-meta ml-2 font-normal">
                      · {formatRelative(c.created_at)}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-[15px] text-[#2B3050]">{c.body}</p>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-[#5A6B7E]">
                    {commentsEnabled && (
                      <button
                        type="button"
                        onClick={() => setReplyTo(c)}
                        className="hover:text-[#1F2340]"
                      >
                        Responder
                      </button>
                    )}
                    {c.is_mine ? (
                      <button
                        type="button"
                        onClick={() => void handleDelete(c.id)}
                        className="hover:text-red-700"
                      >
                        Eliminar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReportingId(reportingId === c.id ? null : c.id);
                          setReportReason("");
                        }}
                        className="hover:text-[#1F2340]"
                      >
                        Reportar
                      </button>
                    )}
                  </div>

                  {reportingId === c.id && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <input
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        maxLength={300}
                        placeholder="Motivo del reporte…"
                        className="h-9 flex-1 rounded-lg border border-[#C9CFD6] bg-white px-3 text-xs text-[#1F2340]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReport(c.id)}
                        className="ma-pill on"
                      >
                        Enviar
                      </button>
                    </div>
                  )}

                  {replies.map((r) => (
                    <div
                      key={r.id}
                      className={`ma-cm mt-3 ${r.is_official_reply ? "ma-cm-her" : ""}`}
                    >
                      <span className="ma-av h-9 w-9" aria-hidden="true">
                        {r.is_official_reply ? "G" : r.author_first_name[0]?.toUpperCase() || "M"}
                      </span>
                      <div>
                        <p className="m-0 text-sm font-medium text-[#1F2340]">
                          {r.author_first_name}
                          {r.is_official_reply && (
                            <span className="ma-badge ma-b-gal ml-2 text-[10px]">Galene</span>
                          )}
                          <span className="ma-meta ml-2 font-normal">
                            · {formatRelative(r.created_at)}
                          </span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[15px] text-[#2B3050]">
                          {r.body}
                        </p>
                        <div className="mt-1.5 flex gap-4 text-xs text-[#5A6B7E]">
                          {r.is_mine && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(r.id)}
                              className="hover:text-red-700"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>

      {hasMore && (
        <div className="mt-6 text-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMore()}
            className="ma-pill"
          >
            {loadingMore ? "Cargando…" : "Ver más comentarios"}
          </button>
        </div>
      )}
    </section>
  );
}
