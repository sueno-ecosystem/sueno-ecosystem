"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  MessageSquareReply,
  ShieldAlert,
  Trash2,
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
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";

type CommentRow = Database["public"]["Tables"]["comments"]["Row"];
type ReportRow = Database["public"]["Tables"]["comment_reports"]["Row"];
type BanRow = Database["public"]["Tables"]["comment_bans"]["Row"];
type PostSummary = { id: string; title: string; slug: string };

const STATUS_FILTERS = ["all", "reported", "visible", "hidden", "removed"] as const;

export function CommentsModerationQueue({
  initialComments,
  initialReports,
  initialBans,
  posts,
  initialCommentsEnabled,
  role,
}: {
  initialComments: CommentRow[];
  initialReports: ReportRow[];
  initialBans: BanRow[];
  posts: PostSummary[];
  initialCommentsEnabled: boolean;
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const [tab, setTab] = useState<"queue" | "bans">("queue");
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [comments, setComments] = useState<CommentRow[]>(initialComments);
  const [reports, setReports] = useState<ReportRow[]>(initialReports);
  const [bans, setBans] = useState<BanRow[]>(initialBans);
  const [commentsEnabled, setCommentsEnabled] = useState(initialCommentsEnabled);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [replyingTo, setReplyingTo] = useState<CommentRow | null>(null);
  const [replyBody, setReplyBody] = useState("");

  const postMap = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);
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

  // Sort: unresolved reported comments first, then newest
  const sortedFiltered = useMemo(() => {
    const list = comments.filter((c) => {
      if (filter === "reported") return (unresolvedByComment.get(c.id)?.length ?? 0) > 0;
      if (filter !== "all" && c.status !== filter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const aRep = unresolvedByComment.get(a.id)?.length ?? 0;
      const bRep = unresolvedByComment.get(b.id)?.length ?? 0;
      if (aRep !== bRep) return bRep - aRep;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [comments, filter, unresolvedByComment]);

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
        ? "Member comments enabled globally (logged to audit_log)."
        : "Member comments disabled globally — only admins can post official replies."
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
      setToast(res.error ?? "Failed to update status.");
      return;
    }
    setComments((prev) => prev.map((c) => (c.id === comment.id ? res.data! : c)));
    setToast(`Comment marked ${status}.`);
    router.refresh();
  }

  async function submitOfficialReply(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !replyingTo || !replyBody.trim()) return;
    setBusyId(replyingTo.id);
    setToast(null);
    // Replies are strictly 1 level: attach to root comment if replying to a reply
    const targetParentId = replyingTo.parent_id ?? replyingTo.id;
    const res = await postOfficialReplyAction({
      postId: replyingTo.post_id,
      parentId: targetParentId,
      body: replyBody.trim(),
    });
    setBusyId(null);
    if (res.error || !res.data) {
      setToast(res.error ?? "Failed to post official reply.");
      return;
    }
    setComments((prev) => [res.data!, ...prev]);
    setReplyingTo(null);
    setReplyBody("");
    setToast("Posted official Galene reply.");
    router.refresh();
  }

  async function resolveReport(reportId: string) {
    if (!canEdit) return;
    setBusyId(reportId);
    const res = await resolveReportAction(reportId);
    setBusyId(null);
    if (res.error) {
      setToast(res.error);
      return;
    }
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId ? { ...r, resolved_at: new Date().toISOString() } : r
      )
    );
    setToast("Report marked resolved.");
    router.refresh();
  }

  async function banUser(userId: string) {
    if (!canEdit) return;
    setBusyId(`ban-${userId}`);
    const res = await banCommentUserAction({ userId, reason: "Moderated in admin queue" });
    setBusyId(null);
    if (res.error) {
      setToast(res.error);
      return;
    }
    setBans((prev) => [
      {
        user_id: userId,
        reason: "Moderated in admin queue",
        banned_by: null,
        created_at: new Date().toISOString(),
      },
      ...prev.filter((b) => b.user_id !== userId),
    ]);
    setToast("User blocked from commenting.");
    router.refresh();
  }

  async function unbanUser(userId: string) {
    if (!canEdit) return;
    setBusyId(`unban-${userId}`);
    const res = await unbanCommentUserAction(userId);
    setBusyId(null);
    if (res.error) {
      setToast(res.error);
      return;
    }
    setBans((prev) => prev.filter((b) => b.user_id !== userId));
    setToast("User unbanned.");
    router.refresh();
  }

  const totalUnresolved = reports.filter((r) => !r.resolved_at).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Comments &amp; Moderation</h1>
          <p className="text-sm text-fg-muted">
            Reported comments appear first. All moderation actions are logged to audit_log.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-bg-subtle px-3.5 py-2">
          <div className="text-xs">
            <p className="font-medium text-fg">
              Comments: {commentsEnabled ? "Enabled" : "Paused (Kill switch)"}
            </p>
            <p className="text-[11px] text-fg-muted">
              {isOwner ? "Owner kill switch (DB-enforced)" : "Owner only"}
            </p>
          </div>
          <button
            type="button"
            disabled={!isOwner || busyId === "kill-switch"}
            onClick={() => void toggleKillSwitch()}
            className={`h-8 rounded-md px-3 text-xs font-medium disabled:opacity-50 ${
              commentsEnabled
                ? "border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "bg-accent text-accent-fg"
            }`}
          >
            {commentsEnabled ? "Disable comments" : "Enable comments"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-md border border-border bg-bg-subtle px-4 py-2 text-xs text-fg">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-border">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab("queue")}
            className={`border-b-2 px-3 py-2 text-xs font-medium ${
              tab === "queue" ? "border-accent text-fg" : "border-transparent text-fg-muted"
            }`}
          >
            Moderation queue ({comments.length}
            {totalUnresolved > 0 ? ` · ${totalUnresolved} reported` : ""})
          </button>
          <button
            type="button"
            onClick={() => setTab("bans")}
            className={`border-b-2 px-3 py-2 text-xs font-medium ${
              tab === "bans" ? "border-accent text-fg" : "border-transparent text-fg-muted"
            }`}
          >
            Blocked users ({bans.length})
          </button>
        </div>
      </div>

      {tab === "queue" && (
        <>
          <div className="md:hidden">
            <select
              aria-label="Filter comments"
              value={filter}
              onChange={(e) => setFilter(e.target.value as (typeof STATUS_FILTERS)[number])}
              className="h-11 w-full rounded-md border border-border bg-bg-subtle px-3 text-sm capitalize text-fg"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="hidden flex-wrap gap-1.5 md:flex">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-8 rounded-md border px-2.5 text-xs capitalize ${
                  filter === f
                    ? "border-accent bg-accent/10 font-medium text-fg"
                    : "border-border bg-bg-subtle text-fg-muted hover:text-fg"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {sortedFiltered.length === 0 ? (
            <div className="rounded-lg border border-border bg-bg-subtle p-8 text-center text-sm text-fg-muted">
              No comments match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {sortedFiltered.map((c) => {
                const post = postMap.get(c.post_id);
                const openReports = unresolvedByComment.get(c.id) ?? [];
                const isBanned = bannedSet.has(c.user_id);

                return (
                  <div
                    key={c.id}
                    className={`rounded-lg border bg-bg p-4 space-y-3 ${
                      openReports.length > 0 ? "border-amber-500/50" : "border-border"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={c.status} />
                        {c.is_official_reply && (
                          <span className="rounded border border-accent/40 bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-fg">
                            Galene (Official)
                          </span>
                        )}
                        {openReports.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            <Flag className="h-3 w-3" />
                            {openReports.length} report{openReports.length > 1 ? "s" : ""}
                          </span>
                        )}
                        {isBanned && (
                          <span className="rounded border border-red-500/40 bg-red-500/10 px-1.5 py-0.5 text-[11px] text-red-500">
                            Blocked user
                          </span>
                        )}
                        <span className="font-mono text-fg-muted">
                          User {c.user_id.slice(0, 8)}
                        </span>
                        <span className="text-fg-muted">·</span>
                        <span className="text-fg-muted">
                          on <strong>{post?.title ?? c.post_id.slice(0, 8)}</strong>
                        </span>
                      </div>
                      <span className="text-fg-muted">{formatDateTime(c.created_at)}</span>
                    </div>

                    <p className="whitespace-pre-wrap text-sm text-fg">
                      {c.status === "removed" && !c.body ? (
                        <span className="italic text-fg-muted">[Removed by author]</span>
                      ) : (
                        c.body
                      )}
                    </p>

                    {openReports.length > 0 && (
                      <div className="space-y-1.5 rounded-md border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs">
                        {openReports.map((r) => (
                          <div key={r.id} className="flex items-center justify-between gap-2">
                            <span className="text-fg">
                              <ShieldAlert className="mr-1 inline h-3.5 w-3.5 text-amber-500" />
                              {r.reason}
                            </span>
                            {canEdit && (
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() => void resolveReport(r.id)}
                                className="inline-flex items-center gap-1 rounded border border-border bg-bg px-2 py-0.5 text-[11px] text-fg hover:border-accent"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Resolve
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {canEdit && (
                      <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 sm:flex sm:flex-wrap sm:items-center">
                        {c.status !== "visible" && (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void setStatus(c, "visible")}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-fg hover:bg-bg-subtle sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs"
                          >
                            <Eye className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> Restore
                          </button>
                        )}
                        {c.status === "visible" && (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void setStatus(c, "hidden")}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-fg-muted hover:text-fg sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs"
                          >
                            <EyeOff className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> Hide
                          </button>
                        )}
                        {c.status !== "removed" && (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => void setStatus(c, "removed")}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm text-fg-muted hover:text-red-500 sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs"
                          >
                            <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> Remove
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo(c);
                            setReplyBody("");
                          }}
                          className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm font-medium text-fg hover:bg-accent/20 sm:col-span-1 sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs"
                        >
                          <MessageSquareReply className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> Reply as Galene
                        </button>
                        {!c.is_official_reply && !isBanned && (
                          <button
                            type="button"
                            disabled={busyId === `ban-${c.user_id}`}
                            onClick={() => void banUser(c.user_id)}
                            className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-red-500/30 px-3 py-2 text-sm text-red-500 hover:bg-red-500/10 sm:col-span-1 sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs"
                          >
                            <Ban className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> Block user
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "bans" && (
        <div className="overflow-hidden rounded-lg border border-border bg-bg">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">User ID</th>
                <th className="px-4 py-2.5 font-medium">Reason</th>
                <th className="px-4 py-2.5 font-medium">Blocked at</th>
                {canEdit && <th className="px-4 py-2.5 text-right font-medium">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bans.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-fg-muted">
                    No blocked users.
                  </td>
                </tr>
              ) : (
                bans.map((b) => (
                  <tr key={b.user_id}>
                    <td className="px-4 py-3 font-mono text-xs text-fg">{b.user_id}</td>
                    <td className="px-4 py-3 text-xs text-fg-muted">{b.reason ?? "—"}</td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {formatDateTime(b.created_at)}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyId === `unban-${b.user_id}`}
                          onClick={() => void unbanUser(b.user_id)}
                          className="rounded border border-border px-2.5 py-1 text-xs text-fg hover:bg-bg-subtle"
                        >
                          Unblock
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {replyingTo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reply as Galene"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:px-4"
          onClick={() => setReplyingTo(null)}
        >
          <form
            onSubmit={submitOfficialReply}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full space-y-4 overflow-y-auto rounded-t-2xl border border-border bg-bg p-5 shadow-xl md:max-w-lg md:rounded-lg md:p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-fg">Reply as Galene</h2>
              <p className="mt-1 text-xs text-fg-muted">
                Posted with the highlighted official Galene badge.
              </p>
            </div>
            <blockquote className="rounded border-l-2 border-border bg-bg-subtle px-3 py-2 text-xs text-fg-muted">
              {replyingTo.body.slice(0, 200)}
            </blockquote>
            <textarea
              autoFocus
              required
              rows={4}
              maxLength={1000}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Write official reply…"
              className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="h-9 rounded-md border border-border px-4 text-xs font-medium text-fg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === replyingTo.id}
                className="h-9 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg disabled:opacity-60"
              >
                Post official reply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
