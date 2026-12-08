"use client";

import { useState } from "react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { hotelTodayDateString } from "@/lib/admin/timezone";

export function RestaurantReportsWorkspace() {
  const today = hotelTodayDateString();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runReport() {
    setError(null);
    const res = await fetch(`/api/admin/dining/reports?from=${from}&to=${to}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Report failed");
      return;
    }
    setReport(json.data as Record<string, unknown>);
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <ReportsFilters from={from} to={to} onFrom={setFrom} onTo={setTo} onRun={() => void runReport()} />
      {error ? <p className="text-sm text-[var(--admin-error)]">{error}</p> : null}
      {report ? (
        <pre className="overflow-x-auto rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-4 text-xs">
          {JSON.stringify(report, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

function ReportsFilters({
  from,
  to,
  onFrom,
  onTo,
  onRun,
}: {
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
  onRun: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-3 items-end">
      <label className="text-sm">
        From
        <AdminInput type="date" value={from} onChange={(e) => onFrom(e.target.value)} />
      </label>
      <label className="text-sm">
        To
        <AdminInput type="date" value={to} onChange={(e) => onTo(e.target.value)} />
      </label>
      <AdminButton type="button" onClick={onRun}>
        Run report
      </AdminButton>
    </div>
  );
}