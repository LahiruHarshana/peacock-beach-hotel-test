"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ROLES } from "@/lib/auth/roles";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { StaffWorkspaceNav } from "./staff-workspace-nav";

type StaffRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  departmentId: string | null;
  jobTitle: string | null;
  lastLoginAt: string | null;
  version: number;
};

export function StaffDirectoryWorkspace({ canCreate }: { canCreate: boolean }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: "1", pageSize: "50" });
    if (q.trim()) params.set("q", q.trim());
    if (role) params.set("role", role);
    if (status) params.set("status", status);
    const res = await fetch(`/api/admin/staff?${params}`);
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setError(json.error?.message ?? "Unable to load staff.");
      setRows([]);
    } else {
      setRows(json.data.items);
    }
    setLoading(false);
  }, [q, role, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  return (
    <div>
      <StaffWorkspaceNav />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Search
          <AdminInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Role
          <select
            className="rounded-md border border-[var(--admin-border)] bg-transparent px-2 py-2 text-sm"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">All roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Status
          <select
            className="rounded-md border border-[var(--admin-border)] bg-transparent px-2 py-2 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
        <AdminLoadingButton type="button" size="sm" loading={loading} onClick={() => void load()}>
          Apply filters
        </AdminLoadingButton>
        {canCreate ? (
          <Link
            href="/admin/staff/new"
            className="ml-auto rounded-lg bg-[var(--admin-primary)] px-4 py-2 text-sm font-medium text-white"
          >
            Create staff
          </Link>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <AdminDataTable
        columns={[
          { id: "name", header: "Name", cell: (row) => row.name },
          { id: "email", header: "Email", cell: (row) => row.email },
          { id: "role", header: "Role", cell: (row) => row.role },
          { id: "status", header: "Status", cell: (row) => row.status },
          {
            id: "actions",
            header: "",
            cell: (row) => (
              <Link href={`/admin/staff/${row.id}`} className="text-sm font-medium text-[var(--admin-primary)]">
                Open
              </Link>
            ),
          },
        ]}
        rows={rows}
        loading={loading}
        emptyDescription="No staff accounts match these filters."
      />
    </div>
  );
}