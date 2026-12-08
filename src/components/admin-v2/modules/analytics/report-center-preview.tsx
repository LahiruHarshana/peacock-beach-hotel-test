"use client";

import { useState } from "react";
import type { ReportCatalogEntry } from "@/server/services/analytics/reports-catalog";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

export function ReportCenterPreview({
  reports,
  canExport,
  defaultFrom,
  defaultTo,
}: {
  reports: ReportCatalogEntry[];
  canExport: boolean;
  defaultFrom: string;
  defaultTo: string;
}) {
  const [selected, setSelected] = useState(reports[0]?.id ?? "");
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const entry = reports.find((r) => r.id === selected);

  async function loadPreview() {
    setError(null);
    setPreview(null);
    if (!entry) return;
    const paths: Record<string, string> = {
      "executive-summary": "/api/admin/analytics/overview",
      "enquiry-performance": "/api/admin/analytics/enquiries",
      "restaurant-operations": "/api/admin/analytics/restaurant",
      "staff-security-activity": "/api/admin/analytics/security",
    };
    const path = paths[entry.id];
    if (!path) {
      setPreview("Preview available in module view for this report type.");
      return;
    }
    const res = await fetch(`${path}?from=${from}&to=${to}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Preview failed");
      return;
    }
    setPreview(JSON.stringify(json.data, null, 2));
  }

  return (
    <div className="mt-8 space-y-4 rounded-lg border border-[var(--admin-border)] p-4">
      <h2 className="text-sm font-semibold">Report preview</h2>
      <label className="block text-sm">
        <span className="mb-1 block text-[var(--admin-text-secondary)]">Report</span>
        <select
          className="w-full max-w-md rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-sm"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          {reports.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          From
          <AdminInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-sm">
          To
          <AdminInput type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <AdminButton type="button" onClick={() => void loadPreview()}>
        Load preview
      </AdminButton>
      {error ? <p className="text-sm text-[var(--admin-error)]">{error}</p> : null}
      {preview ? (
        <pre className="max-h-96 overflow-auto rounded-md border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-3 text-xs">
          {preview}
        </pre>
      ) : null}
      {entry?.supportsCsv && canExport ? (
        <a
          className="inline-block text-sm text-[var(--admin-accent)] underline"
          href={`/api/admin/reports/${entry.id}/export?from=${from}&to=${to}`}
        >
          Export CSV for selected range
        </a>
      ) : null}
    </div>
  );
}