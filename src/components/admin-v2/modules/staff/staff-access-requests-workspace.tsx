"use client";

import { useCallback, useEffect, useState } from "react";
import { ROLES } from "@/lib/auth/roles";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type Row = {
  id: string;
  requestedRole: string;
  currentRole: string;
  reason: string;
  status: string;
  version: number;
};

export function StaffAccessRequestsWorkspace({ mode }: { mode: "self" | "review" }) {
  const [items, setItems] = useState<Row[]>([]);
  const [role, setRole] = useState<(typeof ROLES)[number]>("EDITOR");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);

  const base = mode === "self" ? "/api/admin/account/access-requests" : "/api/admin/staff/access-requests";

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(base);
    const json = await res.json();
    if (json.ok) setItems(json.data.items);
    setLoading(false);
  }, [base]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/account/access-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestedRole: role, reason }),
    });
    setReason("");
    await load();
  }

  return (
    <div className="space-y-4">
      {mode === "self" ? (
        <form onSubmit={(e) => void submit(e)} className="max-w-lg space-y-3 rounded-lg border border-[var(--admin-border)] p-4">
          <h2 className="font-semibold">Submit request</h2>
          <select className="w-full rounded-md border border-[var(--admin-border)] px-2 py-2 text-sm" value={role} onChange={(e) => setRole(e.target.value as (typeof ROLES)[number])}>
            {ROLES.filter((r) => r !== "OWNER").map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <AdminInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Business reason" required />
          <AdminLoadingButton type="submit" loading={loading}>
            Submit
          </AdminLoadingButton>
        </form>
      ) : null}
      <ul className="divide-y divide-[var(--admin-border)] rounded-lg border border-[var(--admin-border)]">
        {items.map((row) => (
          <li key={row.id} className="space-y-1 px-4 py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-mono">
                {row.currentRole} → {row.requestedRole}
              </span>
              <span>{row.status}</span>
            </div>
            <p className="text-[var(--admin-text-secondary)]">{row.reason}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}