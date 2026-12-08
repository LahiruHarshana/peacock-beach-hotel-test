"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type Dept = { id: string; name: string; description: string | null; active: boolean; staffCount: number; version: number };

export function StaffDepartmentsWorkspace({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<Dept[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/staff/departments");
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function createDepartment(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/staff/departments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setName("");
    await load();
  }

  return (
    <div className="space-y-4">
      {canManage ? (
        <form onSubmit={(e) => void createDepartment(e)} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            New department
            <AdminInput value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <AdminLoadingButton type="submit" size="sm" loading={loading}>
            Create
          </AdminLoadingButton>
        </form>
      ) : null}
      <ul className="divide-y divide-[var(--admin-border)] rounded-lg border border-[var(--admin-border)]">
        {items.map((dept) => (
          <li key={dept.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span className="font-medium">{dept.name}</span>
            <span className="text-[var(--admin-text-secondary)]">
              {dept.staffCount} staff · {dept.active ? "Active" : "Inactive"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}