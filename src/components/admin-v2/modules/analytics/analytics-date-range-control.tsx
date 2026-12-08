"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import type { AnalyticsDatePreset } from "@/lib/analytics/date-range";

const PRESETS: { id: AnalyticsDatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last_7_days", label: "Last 7 days" },
  { id: "last_30_days", label: "Last 30 days" },
  { id: "this_month", label: "This month" },
  { id: "previous_month", label: "Previous month" },
  { id: "this_year", label: "This year" },
];

export function AnalyticsDateRangeControl({
  preset,
  from,
  to,
  compare,
  compareFrom,
  compareTo,
}: {
  preset: string;
  from: string;
  to: string;
  compare: boolean;
  compareFrom?: string;
  compareTo?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function pushParams(mutator: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutator(params);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4 rounded-lg border border-[var(--admin-border)] p-4" role="group" aria-label="Analytics date range">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((item) => (
          <AdminButton
            key={item.id}
            type="button"
            variant={preset === item.id ? "primary" : "secondary"}
            onClick={() =>
              pushParams((p) => {
                p.set("preset", item.id);
                p.delete("from");
                p.delete("to");
              })
            }
          >
            {item.label}
          </AdminButton>
        ))}
        <AdminButton
          type="button"
          variant={preset === "custom" ? "primary" : "secondary"}
          onClick={() => pushParams((p) => p.set("preset", "custom"))}
        >
          Custom
        </AdminButton>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--admin-text-secondary)]">From</span>
          <AdminInput
            type="date"
            value={from}
            onChange={(e) =>
              pushParams((p) => {
                p.set("preset", "custom");
                p.set("from", e.target.value);
              })
            }
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--admin-text-secondary)]">To</span>
          <AdminInput
            type="date"
            value={to}
            onChange={(e) =>
              pushParams((p) => {
                p.set("preset", "custom");
                p.set("to", e.target.value);
              })
            }
          />
        </label>
        <label htmlFor="analytics-compare" className="flex items-center gap-2 text-sm">
          <input
            id="analytics-compare"
            type="checkbox"
            checked={compare}
            onChange={(e) =>
              pushParams((p) => {
                if (e.target.checked) p.set("compare", "1");
                else p.delete("compare");
              })
            }
          />
          Compare prior period
        </label>
      </div>

      <p className="text-xs text-[var(--admin-text-secondary)]">
        Period {from} → {to} (Asia/Colombo).{" "}
        {compare && compareFrom && compareTo ? `Comparison ${compareFrom} → ${compareTo}.` : null}
      </p>
    </div>
  );
}