"use client";

import { useState } from "react";
import { ROLES } from "@/lib/auth/roles";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { StaffWorkspaceNav } from "./staff-workspace-nav";

export type StaffDetailProps = {
  staff: {
    id: string;
    email: string;
    name: string;
    role: string;
    status: string;
    version: number;
    effectivePermissions?: string[];
  };
  permissions: {
    canUpdate: boolean;
    canAssignRole: boolean;
    canActivate: boolean;
    canDeactivate: boolean;
    canResetPassword: boolean;
    canRevokeSessions: boolean;
  };
};

export function StaffDetailWorkspace({ staff: initial, permissions }: StaffDetailProps) {
  const [staff, setStaff] = useState(initial);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function patchRole(role: string) {
    setBusy(true);
    const res = await fetch(`/api/admin/staff/${staff.id}/role`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, version: staff.version }),
    });
    const json = await res.json();
    setBusy(false);
    if (json.ok) {
      setStaff((s) => ({ ...s, ...json.data, version: json.data.version }));
      setMessage("Role updated. Other sessions were revoked.");
    } else setMessage(json.error?.message ?? "Update failed.");
  }

  async function toggleStatus(next: "ACTIVE" | "INACTIVE") {
    setBusy(true);
    const path = next === "ACTIVE" ? "activate" : "deactivate";
    const res = await fetch(`/api/admin/staff/${staff.id}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: staff.version }),
    });
    const json = await res.json();
    setBusy(false);
    if (json.ok) {
      setStaff((s) => ({ ...s, status: json.data.status, version: json.data.version }));
      setMessage(`Account ${next === "ACTIVE" ? "activated" : "deactivated"}.`);
    } else setMessage(json.error?.message ?? "Action failed.");
  }

  async function resetPassword() {
    setBusy(true);
    const res = await fetch(`/api/admin/staff/${staff.id}/password-reset`, { method: "POST" });
    const json = await res.json();
    setBusy(false);
    if (json.ok) setResetToken(json.data.resetToken as string);
    else setMessage(json.error?.message ?? "Reset failed.");
  }

  return (
    <div>
      <StaffWorkspaceNav />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-[var(--admin-border)] p-4">
          <h2 className="text-lg font-semibold">{staff.name}</h2>
          <p className="text-sm text-[var(--admin-text-secondary)]">{staff.email}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt>Role</dt>
              <dd className="font-mono">{staff.role}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Status</dt>
              <dd>{staff.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Version</dt>
              <dd>{staff.version}</dd>
            </div>
          </dl>
        </section>
        <section className="rounded-lg border border-[var(--admin-border)] p-4 space-y-3">
          <h3 className="font-semibold">Actions</h3>
          {permissions.canAssignRole ? (
            <label className="block text-sm">
              Assign role
              <select
                className="mt-1 w-full rounded-md border border-[var(--admin-border)] px-2 py-2 text-sm"
                value={staff.role}
                onChange={(e) => void patchRole(e.target.value)}
                disabled={busy}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {permissions.canDeactivate && staff.status === "ACTIVE" ? (
              <AdminLoadingButton type="button" size="sm" variant="secondary" loading={busy} onClick={() => void toggleStatus("INACTIVE")}>
                Deactivate
              </AdminLoadingButton>
            ) : null}
            {permissions.canActivate && staff.status === "INACTIVE" ? (
              <AdminLoadingButton type="button" size="sm" loading={busy} onClick={() => void toggleStatus("ACTIVE")}>
                Activate
              </AdminLoadingButton>
            ) : null}
            {permissions.canResetPassword ? (
              <AdminLoadingButton type="button" size="sm" variant="secondary" loading={busy} onClick={() => void resetPassword()}>
                Password reset
              </AdminLoadingButton>
            ) : null}
          </div>
          {resetToken ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              One-time reset token: <code className="break-all">{resetToken}</code>
            </p>
          ) : null}
          {message ? <p className="text-sm text-[var(--admin-text-secondary)]">{message}</p> : null}
        </section>
      </div>
      {staff.effectivePermissions ? (
        <section className="mt-6">
          <h3 className="mb-2 font-semibold">Effective permissions</h3>
          <ul className="flex flex-wrap gap-2 text-xs">
            {staff.effectivePermissions.map((p) => (
              <li key={p} className="rounded bg-[var(--admin-surface-muted)] px-2 py-1 font-mono">
                {p}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}