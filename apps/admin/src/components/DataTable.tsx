"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Search } from "lucide-react";

export function DataTable<TData>({
  data,
  columns,
  searchPlaceholder = "Search…",
  onRowClick,
  toolbarExtra,
  emptyState,
  renderMobileCard,
}: {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  searchPlaceholder?: string;
  onRowClick?: (row: TData) => void;
  toolbarExtra?: React.ReactNode;
  emptyState?: React.ReactNode;
  renderMobileCard?: (row: TData) => React.ReactNode;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [colsOpen, setColsOpen] = useState(false);

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, columnVisibility, rowSelection },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 20 } },
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted sm:left-2.5 sm:h-3.5 sm:w-3.5" />
            <input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-11 w-full rounded-md border border-border bg-bg pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none sm:h-8 sm:pl-8 sm:text-xs"
            />
          </div>
          {toolbarExtra}
        </div>

        <div className="relative hidden md:block">
          <button
            type="button"
            onClick={() => setColsOpen((v) => !v)}
            className="flex h-8 items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-2.5 text-xs text-fg-muted hover:bg-bg-muted hover:text-fg"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>Columns</span>
          </button>
          {colsOpen && (
            <div className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-border bg-bg p-1.5 shadow-md">
              {table
                .getAllColumns()
                .filter((col) => col.getCanHide())
                .map((col) => (
                  <label
                    key={col.id}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-fg hover:bg-bg-muted"
                  >
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      onChange={col.getToggleVisibilityHandler()}
                      className="accent-accent"
                    />
                    <span className="capitalize">{col.id.replace(/_/g, " ")}</span>
                  </label>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Cards (< 768px) */}
      <div className="space-y-2.5 md:hidden">
        {rows.length === 0 ? (
          <div className="rounded-lg border border-border bg-bg px-4 py-10 text-center text-sm text-fg-muted">
            {emptyState ?? "No rows found."}
          </div>
        ) : (
          rows.map((row) => {
            if (renderMobileCard) {
              return <div key={row.id}>{renderMobileCard(row.original)}</div>;
            }
            const cells = row.getVisibleCells();
            const primaryCell = cells[0];
            const metaCells = cells.slice(1, 5);
            return (
              <div
                key={row.id}
                role={onRowClick ? "button" : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={() => onRowClick?.(row.original)}
                onKeyDown={(e) => {
                  if (onRowClick && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onRowClick(row.original);
                  }
                }}
                className={`rounded-lg border border-border bg-bg p-3.5 ${
                  onRowClick ? "cursor-pointer active:bg-bg-subtle" : ""
                }`}
              >
                {primaryCell && (
                  <div className="text-sm font-medium text-fg">
                    {flexRender(primaryCell.column.columnDef.cell, primaryCell.getContext())}
                  </div>
                )}
                {metaCells.length > 0 && (
                  <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border/70 pt-2.5 text-xs">
                    {metaCells.map((cell) => {
                      const rawHeader = cell.column.columnDef.header;
                      const label =
                        typeof rawHeader === "string"
                          ? rawHeader
                          : cell.column.id.replace(/_/g, " ");
                      return (
                        <div key={cell.id} className="min-w-0">
                          <dt className="truncate text-[10px] uppercase tracking-wider text-fg-muted">
                            {label}
                          </dt>
                          <dd className="mt-0.5 truncate text-fg">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop / Tablet Table (>= 768px) */}
      <div className="hidden overflow-x-auto rounded-lg border border-border bg-bg md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="px-3 py-2 font-medium">
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-fg"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-fg-muted"
                >
                  {emptyState ?? "No rows found."}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={() => onRowClick?.(row.original)}
                  onKeyDown={(e) => {
                    if (onRowClick && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      onRowClick(row.original);
                    }
                  }}
                  className={`transition-colors ${
                    onRowClick
                      ? "cursor-pointer hover:bg-bg-subtle focus:bg-bg-subtle focus:outline-none"
                      : ""
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2.5 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
        <span>
          {table.getFilteredRowModel().rows.length} row(s)
          {Object.keys(rowSelection).length > 0 &&
            ` · ${Object.keys(rowSelection).length} selected`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border hover:bg-bg-muted disabled:opacity-40 sm:h-7 sm:w-7"
          >
            <ChevronLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
          <span>
            Page {table.getState().pagination.pageIndex + 1} of{" "}
            {Math.max(table.getPageCount(), 1)}
          </span>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border hover:bg-bg-muted disabled:opacity-40 sm:h-7 sm:w-7"
          >
            <ChevronRight className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
