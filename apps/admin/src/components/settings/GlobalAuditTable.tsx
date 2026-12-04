"use client";

import { Fragment, useMemo, useState } from "react";
import type { Database } from "@galene/shared";
import { formatDateTime } from "@/lib/format";

type AuditRow = Database["public"]["Tables"]["audit_log"]["Row"];

export function GlobalAuditTable({ rows }: { rows: AuditRow[] }) {
  const [tableFilter, setTableFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const tables = useMemo(
    () => Array.from(new Set(rows.map((r) => r.table_name))).sort(),
    [rows]
  );

  const filtered = useMemo(() => {
    const actorQ = actorFilter.trim().toLowerCase();
    return rows.filter((r) => {
      if (tableFilter !== "all" && r.table_name !== tableFilter) return false;
      if (actorQ && !(r.actor ?? "system").toLowerCase().includes(actorQ)) return false;
      return true;
    });
  }, [rows, tableFilter, actorFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Audit log</h1>
          <p className="text-sm text-fg-muted">
            Global history of content, commerce, Stripe product, and team changes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center">
          <select
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            className="h-11 rounded-md border border-border bg-bg-subtle px-3 text-sm text-fg sm:h-8 sm:px-2.5 sm:text-xs"
          >
            <option value="all">All tables</option>
            {tables.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            placeholder="Filter by actor UUID…"
            className="h-11 w-full rounded-md border border-border bg-bg px-3 font-mono text-sm text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none sm:h-8 sm:w-48 sm:px-2.5 sm:text-xs"
          />
        </div>
      </div>

      {/* Mobile Cards (< 768px) */}
      <div className="space-y-2.5 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg px-4 py-8 text-center text-sm text-fg-muted">
            No audit entries match the current filters.
          </div>
        ) : (
          filtered.map((r) => {
            const open = expandedId === r.id;
            return (
              <div key={r.id} className="rounded-lg border border-border bg-bg p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-fg">{r.table_name}</span>
                  <span className="rounded border border-border bg-bg-subtle px-2 py-0.5 font-mono text-[11px]">
                    {r.action}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
                  <span className="font-mono">
                    {r.actor ? r.actor.slice(0, 8) : "system"}
                  </span>
                  <span>{formatDateTime(r.changed_at)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedId(open ? null : r.id)}
                  className="mt-2.5 inline-flex min-h-[36px] items-center rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg"
                >
                  {open ? "Ocultar cambios" : "Ver cambios"}
                </button>
                {open && (
                  <div className="mt-3 space-y-2.5 border-t border-border pt-3 font-mono text-[11px]">
                    <div>
                      <p className="mb-1 text-fg-muted">old_data</p>
                      <pre className="max-h-48 overflow-auto rounded border border-border bg-bg-subtle p-2 text-fg">
                        {JSON.stringify(r.old_data, null, 2)}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 text-fg-muted">new_data</p>
                      <pre className="max-h-48 overflow-auto rounded border border-border bg-bg-subtle p-2 text-fg">
                        {JSON.stringify(r.new_data, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            <tr>
              <th className="px-4 py-2.5 font-medium">Table</th>
              <th className="px-4 py-2.5 font-medium">Action</th>
              <th className="px-4 py-2.5 font-medium">Row ID</th>
              <th className="px-4 py-2.5 font-medium">Actor</th>
              <th className="px-4 py-2.5 font-medium">When</th>
              <th className="px-4 py-2.5 text-right font-medium">Diff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-fg-muted">
                  No audit entries match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const open = expandedId === r.id;
                return (
                  <Fragment key={r.id}>
                    <tr
                      onClick={() => setExpandedId(open ? null : r.id)}
                      className="cursor-pointer hover:bg-bg-subtle"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-fg">{r.table_name}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded border border-border bg-bg-subtle px-1.5 py-0.5 font-mono text-[11px]">
                          {r.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-fg-muted">
                        {r.row_id ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-fg-muted">
                        {r.actor ? r.actor.slice(0, 8) : "system"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-fg-muted">
                        {formatDateTime(r.changed_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-accent">
                        {open ? "Ocultar" : "Ver cambios"}
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-bg-subtle">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="grid gap-3 font-mono text-[11px] sm:grid-cols-2">
                            <div>
                              <p className="mb-1 text-fg-muted">old_data</p>
                              <pre className="max-h-48 overflow-auto rounded border border-border bg-bg p-2 text-fg">
                                {JSON.stringify(r.old_data, null, 2)}
                              </pre>
                            </div>
                            <div>
                              <p className="mb-1 text-fg-muted">new_data</p>
                              <pre className="max-h-48 overflow-auto rounded border border-border bg-bg p-2 text-fg">
                                {JSON.stringify(r.new_data, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
