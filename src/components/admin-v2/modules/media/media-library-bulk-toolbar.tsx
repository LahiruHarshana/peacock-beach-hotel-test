"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type CollectionOption = { id: string; name: string };

type BulkItem = { id: string; version: number; publicId: string; isProtected?: boolean };

export function MediaLibraryBulkToolbar({
  selected,
  collections,
  onClear,
  onComplete,
}: {
  selected: BulkItem[];
  collections: CollectionOption[];
  onClear: () => void;
  onComplete: (result: { refreshed: boolean }) => void;
}) {
  const [tagInput, setTagInput] = useState("");
  const [collectionId, setCollectionId] = useState(collections[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [lastResults, setLastResults] = useState<Array<{ id: string; ok: boolean; message?: string }>>([]);

  async function runBulk(body: Record<string, unknown>) {
    setBusy(true);
    const res = await fetch("/api/admin/media/bulk-actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Bulk action failed");
      return;
    }
    const data = json.data as {
      results: Array<{ id: string; ok: boolean; message?: string }>;
      successCount: number;
      failureCount: number;
    };
    setLastResults(data.results);
    toast.message(`Bulk finished: ${data.successCount} succeeded, ${data.failureCount} failed.`);
    onComplete({ refreshed: data.successCount > 0 });
  }

  return (
    <div className="sticky top-0 z-10 space-y-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {selected.length} selected
          <button type="button" className="ml-3 text-xs text-[var(--admin-primary)] underline" onClick={onClear}>
            Clear
          </button>
        </p>
      </div>
      <div className="flex flex-wrap gap-2 items-end">
        <AdminInput
          className="max-w-xs"
          placeholder="Tags (comma separated)"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
        />
        <AdminLoadingButton
          type="button"
          size="sm"
          loading={busy}
          disabled={!tagInput.trim()}
          onClick={() =>
            runBulk({
              action: "add_tags",
              assetIds: selected.map((s) => s.id),
              tags: tagInput.split(",").map((t) => t.trim()).filter(Boolean),
            })
          }
        >
          Add tags
        </AdminLoadingButton>
        <AdminLoadingButton
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          disabled={!tagInput.trim()}
          onClick={() =>
            runBulk({
              action: "remove_tags",
              assetIds: selected.map((s) => s.id),
              tags: tagInput.split(",").map((t) => t.trim()).filter(Boolean),
            })
          }
        >
          Remove tags
        </AdminLoadingButton>
      </div>
      <div className="flex flex-wrap gap-2 items-end">
        <label className="text-xs font-medium">
          Collection
          <select
            className="admin-input ml-2 min-w-[12rem]"
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <AdminLoadingButton
          type="button"
          size="sm"
          loading={busy}
          disabled={!collectionId}
          onClick={() =>
            runBulk({ action: "assign_collection", assetIds: selected.map((s) => s.id), collectionId })
          }
        >
          Assign
        </AdminLoadingButton>
        <AdminButton
          type="button"
          size="sm"
          variant="secondary"
          disabled={busy || !collectionId}
          onClick={() =>
            runBulk({ action: "remove_collection", assetIds: selected.map((s) => s.id), collectionId })
          }
        >
          Remove from collection
        </AdminButton>
        <AdminLoadingButton
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          onClick={() =>
            runBulk({
              action: "archive",
              items: selected
                .filter((s) => !s.isProtected)
                .map((s) => ({ id: s.id, version: s.version })),
            })
          }
        >
          Archive eligible
        </AdminLoadingButton>
        <AdminLoadingButton
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          onClick={() =>
            runBulk({
              action: "restore",
              items: selected.map((s) => ({ id: s.id, version: s.version })),
            })
          }
        >
          Restore
        </AdminLoadingButton>
      </div>
      {lastResults.length > 0 ? (
        <ul className="max-h-28 overflow-y-auto text-xs text-[var(--admin-text-secondary)]">
          {lastResults.map((row) => (
            <li key={row.id} className={row.ok ? "text-green-800" : "text-red-800"}>
              {row.id}: {row.ok ? "OK" : row.message ?? "Failed"}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}