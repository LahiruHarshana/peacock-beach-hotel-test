"use client";

import { useMemo, useState } from "react";
import { AdminBulkActionBar } from "@/components/admin-v2/tables/admin-bulk-action-bar";
import { AdminColumnVisibility, type ColumnVisibilityOption } from "@/components/admin-v2/tables/admin-column-visibility";
import { AdminEmptyState } from "@/components/admin-v2/feedback/admin-empty-state";
import { AdminSkeleton } from "@/components/admin-v2/feedback/admin-skeleton";
import { Inbox } from "lucide-react";

export type AdminDataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  hideable?: boolean;
  className?: string;
};

export function AdminDataTable<T extends { id: string }>({
  columns,
  rows,
  loading,
  emptyTitle = "No results",
  emptyDescription,
  selectable,
  selectedIds,
  onSelectedIdsChange,
  bulkActions,
  toolbarExtra,
  storageKey,
}: {
  columns: AdminDataTableColumn<T>[];
  rows: T[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectedIdsChange?: (ids: Set<string>) => void;
  bulkActions?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
  storageKey?: string;
}) {
  const defaultVisibility = useMemo(
    () =>
      Object.fromEntries(columns.map((col) => [col.id, true])) as Record<string, boolean>,
    [columns],
  );
  const [visibility, setVisibility] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined" || !storageKey) return defaultVisibility;
    try {
      const raw = localStorage.getItem(`admin-table-cols:${storageKey}`);
      return raw ? { ...defaultVisibility, ...JSON.parse(raw) } : defaultVisibility;
    } catch {
      return defaultVisibility;
    }
  });

  const visibleColumns = columns.filter((col) => visibility[col.id] !== false);

  function toggleColumn(id: string, visible: boolean) {
    setVisibility((current) => {
      const next = { ...current, [id]: visible };
      if (storageKey) {
        try {
          localStorage.setItem(`admin-table-cols:${storageKey}`, JSON.stringify(next));
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }

  const columnOptions: ColumnVisibilityOption[] = columns
    .filter((c) => c.hideable !== false)
    .map((c) => ({ id: c.id, label: c.header, visible: visibility[c.id] !== false }));

  const allSelected = selectable && rows.length > 0 && rows.every((r) => selectedIds?.has(r.id));
  const someSelected = selectable && (selectedIds?.size ?? 0) > 0;

  function toggleAll() {
    if (!onSelectedIdsChange) return;
    if (allSelected) onSelectedIdsChange(new Set());
    else onSelectedIdsChange(new Set(rows.map((r) => r.id)));
  }

  function toggleRow(id: string) {
    if (!onSelectedIdsChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedIdsChange(next);
  }

  if (loading) {
    return <AdminSkeleton className="h-48 w-full" />;
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {toolbarExtra}
        {columns.some((c) => c.hideable !== false) ? (
          <AdminColumnVisibility columns={columnOptions} onToggle={toggleColumn} />
        ) : null}
      </div>
      {someSelected ? (
        <AdminBulkActionBar selectedCount={selectedIds!.size} onClear={() => onSelectedIdsChange?.(new Set())}>
          {bulkActions}
        </AdminBulkActionBar>
      ) : null}
      {rows.length === 0 ? (
        <AdminEmptyState icon={Inbox} title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-x-auto rounded-xl bg-[var(--admin-surface)] ring-1 ring-[var(--admin-border)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)] text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">
              <tr>
                {selectable ? (
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all rows"
                    />
                  </th>
                ) : null}
                {visibleColumns.map((col) => (
                  <th key={col.id} className={`px-4 py-3 font-medium ${col.className ?? ""}`}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-[var(--admin-border)] last:border-0">
                  {selectable ? (
                    <td className="px-3 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds?.has(row.id) ?? false}
                        onChange={() => toggleRow(row.id)}
                        aria-label={`Select row ${row.id}`}
                      />
                    </td>
                  ) : null}
                  {visibleColumns.map((col) => (
                    <td key={col.id} className={`px-4 py-3 ${col.className ?? ""}`}>
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}