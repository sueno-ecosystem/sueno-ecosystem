"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Heart,
  MessageCircle,
  MessageSquareReply,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import {
  banCommentUserAction,
  moderateCommentAction,
  postOfficialReplyAction,
  resolveReportAction,
  setCommentsEnabledAction,
  unbanCommentUserAction,
} from "@/app/actions/content";
import { formatDateTime, publicMediaUrl } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

type CommentRow = Database["public"]["Tables"]["comments"]["Row"];
type ReportRow = Database["public"]["Tables"]["comment_reports"]["Row"];
type BanRow = Database["public"]["Tables"]["comment_bans"]["Row"];
type PostCardItem = {
  id: string;
  title: string;
  title_es: string | null;
  excerpt: string | null;
  excerpt_es: string | null;
  slug: string;
  type: string;
  status: string;
  cover_key: string | null;
  published_at: string | null;
};

type GridFilter = "all" | "with_comments" | "reported" | "bans";

function postTypeLabel(t: string): string {
  if (t === "episode") return "Podcast";
  if (t === "video") return "Video";
  return "Artículo";
}

export function CommentsModerationQueue({
  initialComments,
  initialReports,
  initialBans,
  posts,
  likesByPostId,
  initialCommentsEnabled,
  role,
}: {
  initialComments: CommentRow[];
  initialReports: ReportRow[];
  initialBans: BanRow[];
  posts: PostCardItem[];
  likesByPostId: Record<string, number>;
  initialCommentsEnabled: boolean;
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [filter, setFilter] = useState<GridFilter>("all");
  const [search, setSearch] = useState("");
  const [comments, setComments] = useState<CommentRow[]>(initialComments);
  const [reports, setReports] = useState<ReportRow[]>(initialReports);
  const [bans, setBans] = useState<BanRow[]>(initialBans);
  const [commentsEnabled, setCommentsEnabled] = useState(initialCommentsEnabled);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Selected post popup state
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<CommentRow | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTriage, setAiTriage] = useState<{
    classification: "safe" | "medical_advice" | "crisis" | "spam";
    reason: string;
  } | null>(null);

  const bannedSet = useMemo(() => new Set(bans.map((b) => b.user_id)), [bans]);

  const unresolvedByComment = useMemo(() => {
    const map = new Map<string, ReportRow[]>();
    for (const r of reports) {
      if (r.resolved_at) continue;
      const arr = map.get(r.comment_id) ?? [];
      arr.push(r);
      map.set(r.comment_id, arr);
    }
    return map;
  }, [reports]);

  // Group comments by post
  const commentsByPost = useMemo(() => {
    const map = new Map<string, CommentRow[]>();
    for (const c of comments) {
      const arr = map.get(c.post_id) ?? [];
      arr.push(c);
      map.set(c.post_id, arr);
    }
    return map;
  }, [comments]);

  // Per-post stats for squared cards
  const postStats = useMemo(() => {
    const map = new Map<
      string,
      {
        totalComments: number;
        visibleComments: number;
        unresolvedReports: number;
        unansweredCount: number;
        latestCommentAt: number;
      }
    >();

    for (const p of posts) {
      const list = commentsByPost.get(p.id) ?? [];
      let visibleComments = 0;
      let unresolvedReports = 0;
      let latestCommentAt = 0;

      const officialReplyParents = new Set<string>();
      for (const c of list) {
        if (c.is_official_reply && c.parent_id) {
          officialReplyParents.add(c.parent_id);
        }
      }

      let unansweredCount = 0;
      for (const c of list) {
        if (c.status === "visible") visibleComments += 1;
        unresolvedReports += unresolvedByComment.get(c.id)?.length ?? 0;
        const ts = new Date(c.created_at).getTime();
        if (ts > latestCommentAt) latestCommentAt = ts;
        if (!c.is_official_reply && c.status === "visible" && !c.parent_id && !officialReplyParents.has(c.id)) {
          unansweredCount += 1;
        }
      }

      map.set(p.id, {
        totalComments: list.length,
        visibleComments,
        unresolvedReports,
        unansweredCount,
        latestCommentAt,
      });
    }
    return map;
  }, [posts, commentsByPost, unresolvedByComment]);

  const totalUnresolvedReports = useMemo(() => {
    let n = 0;
    for (const st of postStats.values()) n += st.unresolvedReports;
    return n;
  }, [postStats]);

  // Sort posts: reported first, then with recent comments, then newest published
  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((p) => {
      const st = postStats.get(p.id);
      if (filter === "with_comments" && (st?.totalComments ?? 0) === 0) return false;
      if (filter === "reported" && (st?.unresolvedReports ?? 0) === 0) return false;
      if (q) {
        const title = (p.title_es || p.title).toLowerCase();
        if (!title.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const sa = postStats.get(a.id);
      const sb = postStats.get(b.id);
      const repDiff = (sb?.unresolvedReports ?? 0) - (sa?.unresolvedReports ?? 0);
      if (repDiff !== 0) return repDiff;
      const latestDiff = (sb?.latestCommentAt ?? 0) - (sa?.latestCommentAt ?? 0);
      if (latestDiff !== 0) return latestDiff;
      const pubA = a.published_at ? new Date(a.published_at).getTime() : 0;
      const pubB = b.published_at ? new Date(b.published_at).getTime() : 0;
      return pubB - pubA;
    });
  }, [posts, postStats, filter, search]);

  const selectedPost = useMemo(
    () => (selectedPostId ? posts.find((p) => p.id === selectedPostId) ?? null : null),
    [posts, selectedPostId]
  );

  // Organize selected post comments into threads (top-level + replies)
  const selectedThreads = useMemo(() => {
    if (!selectedPostId) return [];
    const list = commentsByPost.get(selectedPostId) ?? [];
    const byParent = new Map<string, CommentRow[]>();
    const roots: CommentRow[] = [];

    const byId = new Set(list.map((c) => c.id));
    for (const c of list) {
      if (c.parent_id && byId.has(c.parent_id)) {
        const arr = byParent.get(c.parent_id) ?? [];
        arr.push(c);
        byParent.set(c.parent_id, arr);
      } else {
        roots.push(c);
      }
    }

    // Sort roots: reported first, then newest; sort replies oldest-first so conversations read naturally
    roots.sort((a, b) => {
      const ra = unresolvedByComment.get(a.id)?.length ?? 0;
      const rb = unresolvedByComment.get(b.id)?.length ?? 0;
      if (ra !== rb) return rb - ra;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    return roots.map((root) => ({
      root,
      replies: (byParent.get(root.id) ?? []).sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    }));
  }, [selectedPostId, commentsByPost, unresolvedByComment]);

  // Close popup on Escape & lock body scroll
  useEffect(() => {
    if (!selectedPostId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSelectedPostId(null);
        setReplyingTo(null);
        setReplyBody("");
      }
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedPostId]);

  async function toggleKillSwitch() {
    if (!isOwner) return;
    setBusyId("kill-switch");
    setToast(null);
    const next = !commentsEnabled;
    const res = await setCommentsEnabledAction(next);
    setBusyId(null);
    if (res.error) {
      setToast(res.error);
      return;
    }
    setCommentsEnabled(next);
    setToast(
      next
        ? "Comentarios activados en todo el sitio."
        : "Comentarios pausados — solo el equipo puede publicar respuestas oficiales."
    );
    router.refresh();
  }

  async function setStatus(comment: CommentRow, status: "visible" | "hidden" | "removed") {
    if (!canEdit) return;
    setBusyId(comment.id);
    setToast(null);
    const res = await moderateCommentAction({ commentId: comment.id, status });
    setBusyId(null);
    if (res.error || !res.data) {
      setToast(res.error ?? "No se pudo actualizar el comentario.");
      return;
    }
    setComments((prev) => prev.map((c) => (c.id === comment.id ? res.data! : c)));
    router.refresh();
  }

  async function handleResolveReports(commentId: string) {
    if (!canEdit) return;
    const list = unresolvedByComment.get(commentId) ?? [];
    if (list.length === 0) return;
    setBusyId(commentId);
    for (const r of list) {
      await resolveReportAction(r.id);
    }
    setBusyId(null);
    setReports((prev) =>
      prev.map((r) =>
        r.comment_id === commentId && !r.resolved_at
          ? { ...r, resolved_at: new Date().toISOString() }
          : r
      )
    );
    setToast("Reporte marcado como resuelto.");
    router.refresh();
  }

  async function handleBanToggle(userId: string) {
    if (!canEdit) return;
    setBusyId(userId);
    if (bannedSet.has(userId)) {
      const res = await unbanCommentUserAction(userId);
      setBusyId(null);
      if (res.error) {
        setToast(res.error);
        return;
      }
      setBans((prev) => prev.filter((b) => b.user_id !== userId));
      setToast("Usuario desbloqueado.");
    } else {
      const res = await banCommentUserAction({ userId, reason: "Moderado desde Comentarios" });
      setBusyId(null);
      if (res.error) {
        setToast(res.error);
        return;
      }
      setBans((prev) => [
        {
          user_id: userId,
          reason: "Moderado desde Comentarios",
          banned_by: "",
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setToast("Usuario bloqueado para comentar.");
    }
    router.refresh();
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !selectedPost || !replyBody.trim()) return;
    setBusyId("reply-submit");
    setToast(null);
    const res = await postOfficialReplyAction({
      postId: selectedPost.id,
      parentId: replyingTo ? replyingTo.id : null,
      body: replyBody.trim(),
    });
    setBusyId(null);
    if (res.error || !res.data) {
      setToast(res.error ?? "No se pudo publicar la respuesta.");
      return;
    }
    setComments((prev) => [res.data!, ...prev]);
    setReplyBody("");
    setReplyingTo(null);
    setAiTriage(null);
    setToast("Respuesta oficial publicada.");
    router.refresh();
  }

  async function suggestReplyWithAi() {
    if (!canEdit || !replyingTo || aiBusy) return;
    setAiBusy(true);
    setAiTriage(null);
    setToast(null);
    try {
      const res = await fetch("/api/ai/comment-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId: replyingTo.id }),
      });
      const json = (await res.json()) as {
        data?: {
          classification: "safe" | "medical_advice" | "crisis" | "spam";
          reason: string;
          suggested_reply: string | null;
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setToast(json.error ?? "No se pudo sugerir una respuesta.");
        return;
      }
      setAiTriage({
        classification: json.data.classification,
        reason: json.data.reason,
      });
      if (json.data.suggested_reply) {
        setReplyBody(json.data.suggested_reply);
      }
    } catch {
      setToast("No se pudo conectar con el asistente IA.");
    } finally {
      setAiBusy(false);
    }
  }

  function renderCommentItem(c: CommentRow, isReply = false) {
    const commentReports = unresolvedByComment.get(c.id) ?? [];
    const isBanned = bannedSet.has(c.user_id);

    return (
      <div
        key={c.id}
        className={`rounded-xl border p-3.5 space-y-2 ${
          c.is_official_reply
            ? "border-[#E6D9C2] bg-[#FBF8F3] text-[#1F2340]"
            : commentReports.length > 0
              ? "border-red-500/40 bg-red-500/5"
              : "border-border bg-bg"
        } ${isReply ? "ml-5 sm:ml-8" : ""}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {c.is_official_reply ? (
              <span className="rounded-full bg-[#EFE7D9] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B5430]">
                Galene · Respuesta oficial
              </span>
            ) : (
              <span className="font-medium text-fg">Miembro</span>
            )}
            <span className="text-[11px] text-fg-muted">{formatDateTime(c.created_at)}</span>
            {c.status !== "visible" && <StatusBadge status={c.status} />}
            {commentReports.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-medium text-red-600 dark:text-red-400">
                <Flag className="h-3 w-3" />
                <span>{commentReports.length} reporte(s)</span>
              </span>
            )}
          </div>
        </div>

        <p
          className={`whitespace-pre-line break-words text-sm leading-relaxed ${
            c.is_official_reply ? "text-[#2B3050]" : "text-fg"
          }`}
        >
          {c.body}
        </p>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyingTo(c);
                  setAiTriage(null);
                }}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-accent/40 bg-accent/10 px-2.5 text-[11px] font-medium text-fg hover:border-accent"
              >
                <MessageSquareReply className="h-3 w-3 text-accent" />
                <span>Responder</span>
              </button>
            )}
            {c.status === "visible" ? (
              <button
                type="button"
                disabled={busyId === c.id}
                onClick={() => void setStatus(c, "hidden")}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg-muted hover:text-fg"
              >
                <EyeOff className="h-3 w-3" />
                <span>Ocultar</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busyId === c.id}
                onClick={() => void setStatus(c, "visible")}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg-muted hover:text-fg"
              >
                <Eye className="h-3 w-3" />
                <span>Mostrar</span>
              </button>
            )}
            {c.status !== "removed" && (
              <button
                type="button"
                disabled={busyId === c.id}
                onClick={() => void setStatus(c, "removed")}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg-muted hover:text-red-500"
              >
                <Trash2 className="h-3 w-3" />
                <span>Eliminar</span>
              </button>
            )}
            {commentReports.length > 0 && (
              <button
                type="button"
                disabled={busyId === c.id}
                onClick={() => void handleResolveReports(c.id)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>Resolver reporte</span>
              </button>
            )}
            {!c.is_official_reply && (
              <button
                type="button"
                disabled={busyId === c.user_id}
                onClick={() => void handleBanToggle(c.user_id)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-border bg-bg px-2.5 text-[11px] text-fg-muted hover:text-red-500"
              >
                <Ban className="h-3 w-3" />
                <span>{isBanned ? "Desbloquear" : "Bloquear"}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Comentarios</h1>
          <p className="text-sm text-fg-muted">
            Haz clic en cualquier publicación para ver sus likes y responder comentarios.
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            disabled={busyId === "kill-switch"}
            onClick={() => void toggleKillSwitch()}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition ${
              commentsEnabled
                ? "border-border bg-bg text-fg-muted hover:text-fg"
                : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{commentsEnabled ? "Comentarios activos" : "Comentarios pausados"}</span>
          </button>
        )}
      </div>

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}

      {/* Filter pills + search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs">
          {(
            [
              ["all", "Todas"],
              ["with_comments", "Con comentarios"],
              [
                "reported",
                totalUnresolvedReports > 0
                  ? `Reportados (${totalUnresolvedReports})`
                  : "Reportados",
              ],
              ["bans", `Bloqueados (${bans.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[32px] rounded px-2.5 py-1 transition ${
                filter === key
                  ? "bg-bg font-medium text-fg shadow-xs"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filter !== "bans" && (
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar publicación…"
            className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg placeholder:text-fg-muted sm:w-56"
          />
        )}
      </div>

      {/* Banned users tab */}
      {filter === "bans" ? (
        bans.length === 0 ? (
          <div className="rounded-xl border border-border bg-bg px-4 py-12 text-center text-xs text-fg-muted">
            No hay usuarios bloqueados para comentar.
          </div>
        ) : (
          <div className="space-y-2">
            {bans.map((b) => (
              <div
                key={b.user_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-medium text-fg">Usuario bloqueado</p>
                  <p className="text-fg-muted">
                    {b.reason || "Sin motivo"} · {formatDateTime(b.created_at)}
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={busyId === b.user_id}
                    onClick={() => void handleBanToggle(b.user_id)}
                    className="min-h-[34px] rounded-md border border-border px-3 text-xs font-medium text-fg hover:border-accent"
                  >
                    Desbloquear
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-xl border border-border bg-bg px-4 py-12 text-center text-xs text-fg-muted">
          No hay publicaciones que coincidan con este filtro.
        </div>
      ) : (
        /* SQUARED POST PREVIEW GRID */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPosts.map((p) => {
            const cover = publicMediaUrl(p.cover_key);
            const st = postStats.get(p.id);
            const likes = likesByPostId[p.id] ?? 0;
            const commentCount = st?.visibleComments ?? 0;
            const reportCount = st?.unresolvedReports ?? 0;
            const unanswered = st?.unansweredCount ?? 0;
            const displayTitle = p.title_es || p.title;
            const displayExcerpt = p.excerpt_es || p.excerpt;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPostId(p.id);
                  setReplyingTo(null);
                  setReplyBody("");
                  setAiTriage(null);
                }}
                className="group relative flex aspect-square flex-col justify-between overflow-hidden rounded-2xl border border-border bg-[#FBF8F3] text-left shadow-xs transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {/* Background image OR Galene editorial preview */}
                {cover ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cover}
                      alt={displayTitle}
                      className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14172B]/90 via-[#14172B]/35 to-[#14172B]/25" />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#FBF8F3] via-[#F7F1E6] to-[#EFE5D4]" />
                )}

                {/* Top row: type badge + alerts */}
                <div className="relative z-10 flex flex-wrap items-start justify-between gap-2 p-4">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs ${
                      cover
                        ? "bg-black/45 text-white"
                        : "border border-[#E6D9C2] bg-white/80 text-[#6B5430]"
                    }`}
                  >
                    {postTypeLabel(p.type)}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {reportCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                        <Flag className="h-3 w-3" />
                        <span>{reportCount}</span>
                      </span>
                    )}
                    {unanswered > 0 && (
                      <span className="rounded-full bg-[#B8893E] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                        {unanswered} por responder
                      </span>
                    )}
                  </div>
                </div>

                {/* Middle preview excerpt when there's no cover photo */}
                {!cover && (
                  <div className="relative z-10 px-4">
                    <p className="line-clamp-3 font-serif text-xl leading-snug text-[#1F2340]">
                      {displayTitle}
                    </p>
                    {displayExcerpt && (
                      <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#5A6B7E]">
                        {displayExcerpt}
                      </p>
                    )}
                  </div>
                )}

                {/* Bottom info & stats bar */}
                <div
                  className={`relative z-10 space-y-2.5 p-4 ${
                    cover ? "text-white" : "border-t border-[#E6D9C2]/80 bg-[#FBF8F3]/90 text-[#1F2340]"
                  }`}
                >
                  {cover && (
                    <p className="line-clamp-2 font-serif text-lg leading-snug text-white drop-shadow-xs">
                      {displayTitle}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3.5">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Heart
                          className={`h-3.5 w-3.5 ${cover ? "text-[#E7C278]" : "text-[#B8893E]"}`}
                        />
                        <span>{likes}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <MessageCircle
                          className={`h-3.5 w-3.5 ${cover ? "text-[#E7C278]" : "text-[#B8893E]"}`}
                        />
                        <span>{commentCount}</span>
                      </span>
                    </div>

                    <span
                      className={`text-[11px] font-medium transition group-hover:underline ${
                        cover ? "text-[#E7C278]" : "text-[#6B5430]"
                      }`}
                    >
                      Abrir comentarios →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* POST COMMENTS POPUP MODAL */}
      {selectedPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Comentarios de ${selectedPost.title_es || selectedPost.title}`}
          onClick={() => {
            setSelectedPostId(null);
            setReplyingTo(null);
            setReplyBody("");
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-bg shadow-2xl"
          >
            {/* Popup header */}
            <div className="flex items-start justify-between gap-3 border-b border-border bg-bg-subtle/60 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                {publicMediaUrl(selectedPost.cover_key) && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={publicMediaUrl(selectedPost.cover_key)!}
                    alt={selectedPost.title_es || selectedPost.title}
                    className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-fg">
                    {selectedPost.title_es || selectedPost.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-fg-muted">
                    <span>{postTypeLabel(selectedPost.type)}</span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5 text-accent" />
                      <span>{likesByPostId[selectedPost.id] ?? 0} me gusta</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5 text-accent" />
                      <span>
                        {postStats.get(selectedPost.id)?.visibleComments ?? 0} comentarios
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPostId(null);
                  setReplyingTo(null);
                  setReplyBody("");
                  setAiTriage(null);
                }}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Popup scrollable comments thread */}
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {selectedThreads.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-fg-muted">
                  Aún no hay comentarios en esta publicación. Puedes dejar un comentario oficial de
                  Galene abajo para abrir la conversación.
                </div>
              ) : (
                selectedThreads.map(({ root, replies }) => (
                  <div key={root.id} className="space-y-2">
                    {renderCommentItem(root, false)}
                    {replies.map((reply) => renderCommentItem(reply, true))}
                  </div>
                ))
              )}
            </div>

            {/* Popup sticky official reply composer */}
            {canEdit && (
              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="space-y-2 border-t border-border bg-bg-subtle/50 p-4"
              >
                {replyingTo && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 rounded-md border border-accent/35 bg-accent/10 px-3 py-1.5 text-xs">
                      <p className="truncate text-fg">
                        Respondiendo a: <span className="italic">&ldquo;{replyingTo.body}&rdquo;</span>
                      </p>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => void suggestReplyWithAi()}
                          className="inline-flex items-center gap-1 rounded bg-bg px-2 py-0.5 text-[11px] font-medium text-[#8A6528] ring-1 ring-inset ring-accent/40 hover:bg-accent/10 disabled:opacity-50"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>{aiBusy ? "Pensando…" : "Sugerir con IA"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo(null);
                            setAiTriage(null);
                          }}
                          className="text-[11px] font-medium text-accent hover:underline"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>

                    {aiTriage && (
                      <div
                        className={`rounded-md border px-3 py-1.5 text-[11px] ${
                          aiTriage.classification === "crisis"
                            ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                            : aiTriage.classification === "medical_advice" ||
                                aiTriage.classification === "spam"
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        <strong>
                          {aiTriage.classification === "crisis"
                            ? "Alerta prioritaria (atención humana):"
                            : aiTriage.classification === "medical_advice"
                              ? "Consulta médica (revisa que no haya dosis):"
                              : aiTriage.classification === "spam"
                                ? "Posible spam:"
                                : "Borrador IA listo:"}
                        </strong>{" "}
                        {aiTriage.reason}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder={
                      replyingTo
                        ? "Escribe tu respuesta oficial de Galene…"
                        : "Escribe un comentario oficial de Galene en esta publicación…"
                    }
                    className="flex-1 rounded-lg border border-border bg-bg px-3 py-2 text-base text-fg placeholder:text-fg-muted md:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busyId === "reply-submit" || !replyBody.trim()}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{busyId === "reply-submit" ? "Enviando…" : "Responder"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
