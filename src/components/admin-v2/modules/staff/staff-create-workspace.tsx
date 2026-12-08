"use client";

import { useState } from "react";
import { ROLES } from "@/lib/auth/roles";
import { StaffWorkspaceNav } from "./staff-workspace-nav";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

export function StaffCreateWorkspace() {
  const [form, setForm] = useState({ email: "", name: "", role: "EDITOR" as (typeof ROLES)[number] });
  const [setupToken, setSetupToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok || !json.ok) {
      setError(json.error?.message ?? "Create failed.");
      return;
    }
    setSetupToken(json.data.setupToken as string);
  }

  return (
    <div>
      <StaffWorkspaceNav />
      <form onSubmit={(e) => void submit(e)} className="max-w-lg space-y-4">
        <label className="block text-sm">
          Display name
          <AdminInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="block text-sm">
          Email
          <AdminInput required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="block text-sm">
          Role
          <select
            className="mt-1 w-full rounded-md border border-[var(--admin-border)] px-2 py-2 text-sm"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as (typeof ROLES)[number] })}
          >
            {ROLES.filter((r) => r !== "OWNER").map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {setupToken ? (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            One-time setup token (copy now — not shown again): <code className="break-all">{setupToken}</code>
          </p>
        ) : null}
        <AdminLoadingButton type="submit" loading={loading}>
          Create account
        </AdminLoadingButton>
      </form>
    </div>
  );
}