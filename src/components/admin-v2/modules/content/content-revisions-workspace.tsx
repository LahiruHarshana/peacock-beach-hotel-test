"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { ContentDraftComparisonPanel } from "@/components/admin-v2/modules/content/content-draft-comparison-panel";
import type { ContentCompareRow, ContentMediaField } from "@/lib/content/cms-types";

type RevisionRow = {
  _id: string;
  entityKey: string;
  publishedAt?: string;
  publishedBy?: string;
  source?: string;
  note?: string;
  mediaFields?: ContentMediaField[];
  translationFields?: Record<string, { en?: string; ru?: string }>;
};

function buildRevisionCompare(current: RevisionRow, previous?: RevisionRow): ContentCompareRow[] {
  const rows: ContentCompareRow[] = [];
  const curMedia = current.mediaFields ?? [];
  const prevMedia = previous?.mediaFields ?? [];
  const keys = new Set([...curMedia.map((m) => m.key), ...prevMedia.map((m) => m.key)]);
  for (const key of keys) {
    const live = prevMedia.find((m) => m.key === key);
    const draft = curMedia.find((m) => m.key === key);
    const liveId = live?.previewPath ?? live?.publicId ?? "";
    const draftId = draft?.previewPath ?? draft?.publicId ?? "";
    rows.push({
      key,
      kind: "media",
      status: liveId === draftId ? "unchanged" : "changed",
      label: draft?.label ?? live?.label ?? key,
      live,
      draft,
    });
  }
  const curText = current.translationFields ?? {};
  const prevText = previous?.translationFields ?? {};
  const textKeys = new Set([...Object.keys(curText), ...Object.keys(prevText)]);
  for (const key of textKeys) {
    const live = prevText[key];
    const draft = curText[key];
    const same = (live?.en ?? "") === (draft?.en ?? "") && (live?.ru ?? "") === (draft?.ru ?? "");
    rows.push({ key, kind: "text", status: same ? "unchanged" : "changed", label: key, live, draft });
  }
  return rows;
}

export function ContentRevisionsWorkspace() {
  const router = useRouter();
  const [entityKey, setEntityKey] = useState("");
  const [rows, setRows] = useState<RevisionRow[]>([]);
  const [selected, setSelected] = useState<RevisionRow | null>(null);
  const [dateFrom, setDateFrom] = useState("");

  async function load() {
    if (!entityKey.trim()) return;
    const res = await fetch(`/api/admin/content/revisions?entityKey=${encodeURIComponent(entityKey.trim())}`);
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Failed");
      return;
    }
    const items = (json.data.items ?? []).map((row: RevisionRow & { _id: { toString?: () => string } }) => ({
      ...row,
      _id: String(row._id),
      publishedAt: row.publishedAt ? String(row.publishedAt) : undefined,
    }));
    const filtered = dateFrom
      ? items.filter((row: RevisionRow) => row.publishedAt && row.publishedAt >= dateFrom)
      : items;
    setRows(filtered);
    setSelected(null);
  }

  async function restore(id: string) {
    const res = await fetch(`/api/admin/content/revisions/${id}/restore`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Restore failed");
      return;
    }
    const draftId = String(json.data.draft?._id ?? "");
    toast.success("Draft created from revision");
    if (draftId) router.push(`/admin/content/drafts/${draftId}`);
  }

  const selectedIndex = selected ? rows.findIndex((r) => r._id === selected._id) : -1;
  const previous = selectedIndex >= 0 ? rows[selectedIndex + 1] : undefined;
  const compare = selected ? buildRevisionCompare(selected, previous) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-[12rem] flex-1 rounded border border-[var(--admin-border)] px-2 py-1 text-sm"
          placeholder="entityKey e.g. room:ocean-suite"
          value={entityKey}
          onChange={(e) => setEntityKey(e.target.value)}
        />
        <input
          type="date"
          className="rounded border border-[var(--admin-border)] px-2 py-1 text-sm"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <AdminButton type="button" size="sm" onClick={() => void load()}>
          Load revisions
        </AdminButton>
      </div>
      <p className="text-xs text-[var(--admin-text-secondary)]">
        Includes CMS publishes and direct edits to rooms, events, menu, and settings (see <code>source</code>).
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ul className="space-y-2 text-sm max-h-[24rem] overflow-y-auto">
          {rows.map((row) => (
            <li key={row._id} className="rounded border border-[var(--admin-border)] p-3">
              <button type="button" className="w-full text-left" onClick={() => setSelected(row)}>
                <p className="font-mono text-xs">{row._id}</p>
                <p className="text-xs text-[var(--admin-text-secondary)]">
                  {row.publishedAt ?? "—"} · {row.source ?? "cms"} · {row.publishedBy ?? ""}
                </p>
              </button>
              <AdminButton type="button" size="sm" variant="secondary" className="mt-2" onClick={() => void restore(row._id)}>
                Restore as draft
              </AdminButton>
            </li>
          ))}
        </ul>
        <div>
          {selected ? (
            <>
              <p className="text-sm font-medium mb-2">Revision vs previous</p>
              <ContentDraftComparisonPanel rows={compare} />
            </>
          ) : (
            <p className="text-sm text-[var(--admin-text-secondary)]">Select a revision for field comparison.</p>
          )}
        </div>
      </div>
      <Link href="/admin/content/drafts" className="text-sm text-[var(--admin-primary)] underline">
        Draft list
      </Link>
    </div>
  );
}