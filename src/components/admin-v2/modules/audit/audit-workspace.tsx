"use client";

import { useState } from "react";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { formatHotelDateTime } from "@/lib/admin/timezone";

export type AuditRow = {
  id: string;
  at: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  actorId?: string;
};

export function AuditWorkspace({
  rows,
  filterOptions,
}: {
  rows: AuditRow[];
  filterOptions: { actions: string[]; targetTypes: string[]; actorIds: string[] };
}) {
  const [selected, setSelected] = useState<AuditRow | null>(null);

  return (
    <div className="space-y-4">
    <p className="text-xs text-[var(--admin-text-secondary)]">
      Filters apply via the toolbar URL. Module: target type · Action · Date range · Search.
    </p>
    <details className="rounded-lg border border-[var(--admin-border)] p-3 text-xs text-[var(--admin-text-secondary)]">
      <summary className="cursor-pointer font-medium text-[var(--admin-text-primary)]">Known filter values</summary>
      <p className="mt-2">Actions: {filterOptions.actions.join(", ") || "—"}</p>
      <p className="mt-1">Modules: {filterOptions.targetTypes.join(", ") || "—"}</p>
    </details>
    <AdminDataTable
      storageKey="audit"
      rows={rows}
      columns={[
        { id: "at", header: "When", cell: (r) => formatHotelDateTime(new Date(r.at)) },
        { id: "action", header: "Action", cell: (r) => <AdminStatusBadge status={r.action} /> },
        { id: "target", header: "Target", cell: (r) => `${r.targetType}:${r.targetId}` },
        { id: "summary", header: "Summary", cell: (r) => r.summary },
        {
          id: "open",
          header: "",
          hideable: false,
          cell: (r) => (
            <AdminButton type="button" size="sm" variant="ghost" onClick={() => setSelected(r)}>
              Details
            </AdminButton>
          ),
        },
      ]}
    />
    <AdminDetailDrawer open={!!selected} onOpenChange={(o) => !o && setSelected(null)} title="Audit entry">
      {selected ? (
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Timestamp</dt>
            <dd>{formatHotelDateTime(new Date(selected.at))}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Actor</dt>
            <dd>{selected.actorId ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Action</dt>
            <dd>
              <AdminStatusBadge status={selected.action} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Module</dt>
            <dd>{selected.targetType}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Entity</dt>
            <dd className="break-all font-mono text-xs">{selected.targetId}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--admin-text-secondary)]">Description</dt>
            <dd>{selected.summary}</dd>
          </div>
        </dl>
      ) : null}
    </AdminDetailDrawer>
    </div>
  );
}