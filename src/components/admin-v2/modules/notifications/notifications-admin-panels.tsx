"use client";

import { useEffect, useState } from "react";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

export function NotificationPreferencesPanel() {
  const [data, setData] = useState<{ version: number; deliveryChannels: Record<string, string> } | null>(null);
  useEffect(() => {
    void fetch("/api/admin/notifications/preferences")
      .then((r) => r.json())
      .then((j) => j.ok && setData(j.data));
  }, []);
  return (
    <AdminCard>
      <AdminCardBody className="space-y-3 text-sm text-[var(--admin-text-secondary)]">
        <p>Configure in-app and optional external notification preferences. External channels reflect actual provider configuration only.</p>
        {data ? (
          <ul className="grid gap-1 sm:grid-cols-2">
            {Object.entries(data.deliveryChannels).map(([channel, state]) => (
              <li key={channel}>
                <span className="font-medium text-[var(--admin-text-primary)]">{channel}</span>: {state}
              </li>
            ))}
          </ul>
        ) : (
          <p>Loading preferences…</p>
        )}
      </AdminCardBody>
    </AdminCard>
  );
}

export function NotificationRulesPanel() {
  const [rules, setRules] = useState<Array<{ eventType: string; label: string; enabled: boolean; mandatory?: boolean }>>([]);
  useEffect(() => {
    void fetch("/api/admin/notifications/rules")
      .then((r) => r.json())
      .then((j) => j.ok && setRules(j.data.rules));
  }, []);
  return (
    <AdminCard>
      <AdminCardBody>
        <ul className="divide-y divide-[var(--admin-border)] text-sm">
          {rules.map((rule) => (
            <li key={rule.eventType} className="flex items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium text-[var(--admin-text-primary)]">{rule.label}</p>
                <p className="text-xs text-[var(--admin-text-secondary)]">{rule.eventType}</p>
              </div>
              <span className="text-xs text-[var(--admin-text-secondary)]">
                {rule.mandatory ? "Mandatory" : rule.enabled ? "Enabled" : "Disabled"}
              </span>
            </li>
          ))}
        </ul>
      </AdminCardBody>
    </AdminCard>
  );
}

export function NotificationDeliveryPanel() {
  const [rows, setRows] = useState<Array<{ id: string; channel: string; status: string; failureReason?: string | null }>>([]);
  useEffect(() => {
    void fetch("/api/admin/notifications/delivery?pageSize=50")
      .then((r) => r.json())
      .then((j) => j.ok && setRows(j.data.items));
  }, []);
  return (
    <AdminCard>
      <AdminCardBody>
        <ul className="divide-y divide-[var(--admin-border)] text-sm">
          {rows.map((row) => (
            <li key={row.id} className="py-2">
              <p className="font-medium">{row.channel}</p>
              <p className="text-xs text-[var(--admin-text-secondary)]">
                {row.status}
                {row.failureReason ? ` — ${row.failureReason}` : ""}
              </p>
            </li>
          ))}
          {rows.length === 0 ? <p className="text-[var(--admin-text-secondary)]">No delivery attempts yet.</p> : null}
        </ul>
      </AdminCardBody>
    </AdminCard>
  );
}

export function NotificationHealthPanel() {
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    void fetch("/api/admin/notifications/health")
      .then((r) => r.json())
      .then((j) => j.ok && setHealth(j.data));
  }, []);
  return (
    <AdminCard>
      <AdminCardBody>
        <pre className="overflow-x-auto rounded-lg bg-[var(--admin-surface-muted)] p-3 text-xs">
          {health ? JSON.stringify(health, null, 2) : "Loading diagnostics…"}
        </pre>
        <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">
          Worker heartbeat is updated by `pnpm notifications:process` or authorized POST /api/admin/notifications/process.
        </p>
      </AdminCardBody>
    </AdminCard>
  );
}