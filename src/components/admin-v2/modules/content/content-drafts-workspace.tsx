"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import type { WebsiteContentDraftStatus } from "@/lib/content/cms-types";

type DraftRow = {
  _id: string;
  entityKey: string;
  status: WebsiteContentDraftStatus;
  version: number;
  updatedAt: string;
  createdBy: string;
};

export function ContentDraftsWorkspace() {
  const [items, setItems] = useState<DraftRow[]>([]);
  const [status, setStatus] = useState<string>("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/content/drafts?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load");
      setItems(
        (json.data.items ?? []).map((d: DraftRow & { _id: { toString?: () => string } }) => ({
          ...d,
          _id: typeof d._id === "string" ? d._id : String(d._id),
          updatedAt: String(d.updatedAt),
        })),
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch list when filters change
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <select
          className="rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-1 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {(["DRAFT", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "ARCHIVED"] as const).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <input
          className="min-w-[12rem] flex-1 rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-1 text-sm"
          placeholder="Search entity key…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <AdminButton type="button" size="sm" variant="secondary" onClick={() => void load()}>
          Refresh
        </AdminButton>
      </div>
      {loading ? <p className="text-sm">Loading drafts…</p> : null}
      <div className="overflow-x-auto rounded-xl border border-[var(--admin-border)]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-xs uppercase text-[var(--admin-text-secondary)]">
            <tr>
              <th className="px-3 py-2">Entity</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Version</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-t border-[var(--admin-border)]">
                <td className="px-3 py-2 font-mono text-xs">{item.entityKey}</td>
                <td className="px-3 py-2">{item.status}</td>
                <td className="px-3 py-2">v{item.version}</td>
                <td className="px-3 py-2 text-xs">{item.updatedAt}</td>
                <td className="px-3 py-2 space-x-2">
                  <Link href={`/admin/content/drafts/${item._id}`} className="text-xs text-[var(--admin-primary)] underline">
                    Edit
                  </Link>
                  <Link href={`/admin/content/publishing?draft=${item._id}`} className="text-xs text-[var(--admin-primary)] underline">
                    Workflow
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}