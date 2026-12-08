"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ROLES } from "@/lib/auth/roles";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

type RuleRow = {
  eventType: string;
  label: string;
  enabled: boolean;
  mandatory?: boolean;
  priority: string;
  recipientRoles: string[];
  version: number;
};

export function NotificationsRulesWorkspace() {
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/notifications/rules");
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error?.message ?? "Failed to load rules");
      setLoading(false);
      return;
    }
    setRules(
      json.data.rules.map((r: RuleRow) => ({
        eventType: r.eventType,
        label: r.label,
        enabled: r.enabled,
        mandatory: r.mandatory,
        priority: r.priority,
        recipientRoles: r.recipientRoles ?? [],
        version: r.version,
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const patchRule = async (rule: RuleRow, patch: Partial<Pick<RuleRow, "enabled" | "recipientRoles">>) => {
    const res = await fetch(`/api/admin/notifications/rules/${encodeURIComponent(rule.eventType)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        version: rule.version,
        ...patch,
        confirmPassword: password || undefined,
        confirmOtp: otp || undefined,
      }),
    });
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error?.message ?? "Rule update failed");
      return;
    }
    toast.success("Rule updated");
    void load();
  };

  const toggleRole = (rule: RuleRow, role: string) => {
    const set = new Set(rule.recipientRoles);
    if (set.has(role)) set.delete(role);
    else set.add(role);
    return [...set];
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <AdminCardBody className="space-y-3">
          <p className="text-sm text-[var(--admin-text-secondary)]">
            Step-up: provide your password (and OTP if enabled) before disabling rules or changing recipient roles.
          </p>
          <div className="flex flex-wrap gap-3">
            <input
              type="password"
              placeholder="Confirm password"
              className="h-9 rounded-lg border border-[var(--admin-border)] px-3 text-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <input
              type="text"
              placeholder="Authenticator OTP (if required)"
              className="h-9 rounded-lg border border-[var(--admin-border)] px-3 text-sm"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
          </div>
        </AdminCardBody>
      </AdminCard>
      <AdminCard>
        <AdminCardBody>
          {loading ? <p className="text-sm">Loading…</p> : null}
          <ul className="divide-y divide-[var(--admin-border)]">
            {rules.map((rule) => (
              <li key={rule.eventType} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-[var(--admin-text-primary)]">{rule.label}</p>
                    <p className="text-xs text-[var(--admin-text-secondary)]">{rule.eventType}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      disabled={rule.mandatory}
                      onChange={(e) => void patchRule(rule, { enabled: e.target.checked })}
                    />
                    Enabled
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map((role) => (
                    <button
                      key={role}
                      type="button"
                      className={`rounded-md px-2 py-1 text-xs ${
                        rule.recipientRoles.includes(role)
                          ? "bg-[var(--admin-primary)] text-white"
                          : "bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)]"
                      }`}
                      onClick={() => void patchRule(rule, { recipientRoles: toggleRole(rule, role) })}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </AdminCardBody>
      </AdminCard>
    </div>
  );
}