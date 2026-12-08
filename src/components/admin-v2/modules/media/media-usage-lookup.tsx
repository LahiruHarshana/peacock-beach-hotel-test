"use client";

import { useState } from "react";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

type UsageReport = {
  publicId: string;
  referenceCount: number;
  scanComplete: boolean;
  scanNotes: string[];
  references: Array<{ resourceType: string; resourceId: string; field: string }>;
};

export function MediaUsageLookup() {
  const [publicId, setPublicId] = useState("");
  const [report, setReport] = useState<UsageReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setError(null);
    setReport(null);
    const res = await fetch(`/api/admin/media/usage?publicId=${encodeURIComponent(publicId.trim())}`);
    const json = await res.json();
    if (!json.ok) {
      setError(json.error?.message ?? "Lookup failed");
      return;
    }
    setReport(json.data as UsageReport);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex flex-wrap gap-2">
        <AdminInput placeholder="Cloudinary public ID" value={publicId} onChange={(e) => setPublicId(e.target.value)} />
        <AdminButton type="button" onClick={() => void run()}>
          Inspect
        </AdminButton>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {report ? (
        <div className="rounded-xl border border-[var(--admin-border)] p-4 text-sm">
          <p>
            <strong>{report.referenceCount}</strong> known references · scanComplete: {String(report.scanComplete)}
          </p>
          <ul className="mt-2 list-disc pl-5">
            {report.references.map((ref, idx) => (
              <li key={idx}>
                {ref.resourceType} / {ref.resourceId} ({ref.field})
              </li>
            ))}
          </ul>
          {report.scanNotes.length > 0 ? (
            <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">{report.scanNotes.join(" ")}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}