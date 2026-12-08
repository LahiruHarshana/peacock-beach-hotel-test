"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type SessionRow = {
  id: string;
  userId: string;
  email: string | null;
  status: string;
  lastActivityAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

export function StaffSessionsWorkspace({
  canRevoke,
  currentSessionId,
}: {
  canRevoke: boolean;
  currentSessionId?: string;
}) {
  const [rows, setRows] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/staff/sessions?page=1&pageSize=50&status=ACTIVE");
    const json = await res.json();
    if (json.ok) setRows(json.data.items);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function revoke(id: string) {
    await fetch(`/api/admin/staff/sessions/${id}/revoke`, { method: "POST" });
    await load();
  }

  return (
    <div className="space-y-3">
      <AdminLoadingButton type="button" size="sm" loading={loading} onClick={() => void load()}>
        Refresh
      </AdminLoadingButton>
      <div className="overflow-x-auto rounded-lg border border-[var(--admin-border)]">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-left">
            <tr>
              <th className="px-3 py-2">Staff</th>
              <th className="px-3 py-2">Last activity</th>
              <th className="px-3 py-2">Expires</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-[var(--admin-border)]">
                <td className="px-3 py-2">
                  {row.email ?? row.userId}
                  {row.id === currentSessionId ? (
                    <span className="ml-2 text-xs text-[var(--admin-text-secondary)]">(this device)</span>
                  ) : null}
                </td>
                <td className="px-3 py-2">{new Date(row.lastActivityAt).toLocaleString()}</td>
                <td className="px-3 py-2">{new Date(row.expiresAt).toLocaleString()}</td>
                <td className="px-3 py-2">
                  {canRevoke && row.status === "ACTIVE" ? (
                    <button
                      type="button"
                      className="text-sm text-red-600"
                      onClick={() => void revoke(row.id)}
                      disabled={row.id === currentSessionId}
                    >
                      Revoke
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}