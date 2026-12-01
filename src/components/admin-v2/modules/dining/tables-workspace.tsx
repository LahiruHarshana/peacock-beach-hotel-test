"use client";

import { useMemo, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminTableRowActions } from "@/components/admin-v2/tables/admin-table-row-actions";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export type TableRow = {
  id: string;
  name: string;
  seats: number;
  active: boolean;
  sortOrder: number;
  version: number;
};

export function TablesWorkspace({ tables }: { tables: TableRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as "list" | "grid") || "list";
  const q = (searchParams.get("q") ?? "").toLowerCase();
  const activeFilter = searchParams.get("active") ?? "ALL";

  const [addOpen, setAddOpen] = useState(false);
  const [edit, setEdit] = useState<TableRow | null>(null);
  const [detail, setDetail] = useState<TableRow | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<TableRow | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    return tables.filter((t) => {
      if (activeFilter === "true" && !t.active) return false;
      if (activeFilter === "false" && t.active) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tables, q, activeFilter]);

  function setView(next: "list" | "grid") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  function setActiveFilter(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "ALL") params.delete("active");
    else params.set("active", value);
    router.push(`${pathname}?${params.toString()}`);
  }

  async function createTable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/dining/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.get("name"),
        seats: Number(data.get("seats")),
        sortOrder: Number(data.get("sortOrder") ?? 0),
        active: data.get("active") === "on",
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not create table");
      return;
    }
    toast.success("Table created");
    setAddOpen(false);
    router.refresh();
  }

  async function updateTable(event: React.FormEvent<HTMLFormElement>) {
    if (!edit) return;
    event.preventDefault();
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const res = await fetch(`/api/admin/dining/tables/${edit.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: data.get("name"),
        seats: Number(data.get("seats")),
        sortOrder: Number(data.get("sortOrder")),
        active: data.get("active") === "on",
        version: edit.version,
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      if (res.status === 409) toast.error("Table was updated elsewhere. Refresh and retry.");
      else toast.error(json.error?.message ?? "Update failed");
      return;
    }
    toast.success("Table updated");
    setEdit(null);
    router.refresh();
  }

  async function toggleActive(table: TableRow, active: boolean) {
    setConfirmDeactivate(null);
    setBusy(true);
    const res = await fetch(`/api/admin/dining/tables/${table.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active, version: table.version }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not update status");
      return;
    }
    toast.success(active ? "Table activated" : "Table deactivated");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <AdminViewToggle value={view} onChange={setView} options={[
          { value: "list", label: "List" },
          { value: "grid", label: "Grid" },
        ]} />
        <select
          className="h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="ALL">All tables</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
        <AdminButton type="button" size="sm" className="ml-auto" onClick={() => setAddOpen(true)}>
          Add table
        </AdminButton>
      </div>

      {view === "grid" ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((table) => (
            <li key={table.id} className="rounded-xl p-4 ring-1 ring-[var(--admin-border)]">
              <TableGridCard table={table} onOpen={() => setDetail(table)} onEdit={() => setEdit(table)} />
            </li>
          ))}
        </ul>
      ) : (
        <AdminDataTable
          storageKey="dining-tables"
          rows={filtered}
          columns={[
            { id: "name", header: "Name", cell: (t) => t.name },
            { id: "seats", header: "Seats", cell: (t) => t.seats },
            { id: "order", header: "Order", cell: (t) => t.sortOrder },
            { id: "status", header: "Status", cell: (t) => <AdminStatusBadge status={t.active ? "PUBLISHED" : "DRAFT"} /> },
            {
              id: "actions",
              header: "Actions",
              hideable: false,
              cell: (t) => (
                <AdminTableRowActions
                  actions={[
                    { id: "view", label: "View", onSelect: () => setDetail(t) },
                    { id: "edit", label: "Edit", onSelect: () => setEdit(t) },
                    {
                      id: "toggle",
                      label: t.active ? "Deactivate" : "Activate",
                      onSelect: () => (t.active ? setConfirmDeactivate(t) : void toggleActive(t, true)),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      )}

      <TableFormDialog open={addOpen} onOpenChange={setAddOpen} title="Add table" onSubmit={createTable} loading={busy} />
      <TableFormDialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title="Edit table"
        onSubmit={updateTable}
        loading={busy}
        initial={edit ?? undefined}
      />
      <AdminDetailDrawer open={!!detail} onOpenChange={(o) => !o && setDetail(null)} title={detail?.name ?? "Table"}>
        {detail ? (
          <dl className="space-y-2 text-sm">
            <dt className="text-[var(--admin-text-secondary)]">Seats</dt>
            <dd>{detail.seats}</dd>
            <dt className="text-[var(--admin-text-secondary)]">Sort order</dt>
            <dd>{detail.sortOrder}</dd>
            <dt className="text-[var(--admin-text-secondary)]">Status</dt>
            <dd><AdminStatusBadge status={detail.active ? "PUBLISHED" : "DRAFT"} /></dd>
          </dl>
        ) : null}
      </AdminDetailDrawer>
      <AdminConfirmDialog
        open={!!confirmDeactivate}
        onOpenChange={(o) => !o && setConfirmDeactivate(null)}
        title="Deactivate table?"
        description="Inactive tables are excluded from new public availability."
        confirmLabel="Deactivate"
        destructive
        loading={busy}
        onConfirm={() => {
          if (confirmDeactivate) void toggleActive(confirmDeactivate, false);
        }}
      />
    </div>
  );
}

function TableGridCard({
  table,
  onOpen,
  onEdit,
}: {
  table: TableRow;
  onOpen: () => void;
  onEdit: () => void;
}) {
  return (
    <>
      <button type="button" className="w-full text-left" onClick={onOpen}>
        <p className="text-lg font-semibold">{table.name}</p>
        <p className="text-sm text-[var(--admin-text-secondary)]">{table.seats} seats · order {table.sortOrder}</p>
      </button>
      <div className="mt-2 flex items-center justify-between">
        <AdminStatusBadge status={table.active ? "PUBLISHED" : "DRAFT"} />
        <AdminButton type="button" size="sm" variant="secondary" onClick={onEdit}>
          Edit
        </AdminButton>
      </div>
    </>
  );
}

function TableFormDialog({
  open,
  onOpenChange,
  title,
  onSubmit,
  loading,
  initial,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  loading: boolean;
  initial?: TableRow;
}) {
  return (
    <AdminDialog open={open} onOpenChange={onOpenChange} title={title}>
      <form onSubmit={onSubmit} className="space-y-3">
        <AdminInput name="name" defaultValue={initial?.name} placeholder="Table name" required />
        <AdminInput name="seats" type="number" min={1} defaultValue={initial?.seats ?? 2} placeholder="Seats" required />
        <AdminInput name="sortOrder" type="number" min={0} defaultValue={initial?.sortOrder ?? 0} placeholder="Sort order" />
        <label className="flex items-center gap-2 text-sm">
          <input name="active" type="checkbox" defaultChecked={initial?.active ?? true} /> Active
        </label>
        <AdminLoadingButton type="submit" loading={loading} className="w-full">
          Save
        </AdminLoadingButton>
      </form>
    </AdminDialog>
  );
}