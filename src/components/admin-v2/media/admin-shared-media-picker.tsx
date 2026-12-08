"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";

type MediaRow = {
  id: string;
  publicId: string;
  secureUrl?: string;
  displayName?: string;
  isProtected?: boolean;
  isExistingWebsiteAsset?: boolean;
};

export function AdminSharedMediaPicker({
  open,
  onOpenChange,
  value,
  onSelect,
  category,
  allowUpload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string | null;
  onSelect: (publicId: string | null) => void;
  category?: "rooms" | "events" | "restaurant" | "general";
  allowUpload?: boolean;
}) {
  const [q, setQ] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [collections, setCollections] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "24",
      archiveStatus: "ACTIVE",
      q,
    });
    if (collectionId) params.set("collectionId", collectionId);
    const res = await fetch(`/api/admin/media?${params}`);
    const json = await res.json();
    setLoading(false);
    if (json.ok) {
      setItems((json.data.items as MediaRow[]) ?? []);
      setTotal(json.data.total ?? 0);
    }
  }, [q, collectionId, page]);

  useEffect(() => {
    if (!open) return;
    void fetch("/api/admin/media/collections")
      .then((res) => res.json())
      .then((json) => {
        if (json.ok) {
          setCollections(
            (json.data.items as Array<{ id: string; name: string }>).map((row) => ({
              id: row.id,
              name: row.name,
            })),
          );
        }
      });
  }, [open]);

  return (
    <AdminDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) void load();
      }}
      title="Choose media"
      className="w-[min(100vw-2rem,42rem)]"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <AdminInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="max-w-xs" />
          <select className="admin-input" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">All collections</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <AdminButton type="button" size="sm" onClick={() => void load()}>
            Search
          </AdminButton>
        </div>
        {value ? (
          <p className="text-xs text-[var(--admin-text-secondary)]">
            Current selection: <span className="font-mono">{value}</span>
          </p>
        ) : null}
        {loading ? <p className="text-sm">Loading…</p> : null}
        {!loading && items.length === 0 ? <p className="text-sm text-[var(--admin-text-secondary)]">No eligible assets.</p> : null}
        <ul className="grid max-h-[50vh] gap-3 overflow-y-auto sm:grid-cols-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg ring-1 ring-[var(--admin-border)] p-2">
              {item.secureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.secureUrl} alt="" className="mb-2 h-24 w-full rounded object-cover" />
              ) : null}
              <p className="truncate text-xs font-mono">{item.displayName ?? item.publicId}</p>
              {item.isProtected || item.isExistingWebsiteAsset ? (
                <p className="text-[10px] uppercase text-amber-800">Protected original</p>
              ) : null}
              <AdminButton
                type="button"
                size="sm"
                className="mt-2"
                variant={value === item.publicId ? "primary" : "secondary"}
                onClick={() => {
                  onSelect(item.publicId);
                  onOpenChange(false);
                }}
              >
                {value === item.publicId ? "Selected" : "Use asset"}
              </AdminButton>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between text-sm">
          <AdminButton type="button" size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </AdminButton>
          <span>
            Page {page} · {total} total
          </span>
          <AdminButton type="button" size="sm" variant="secondary" disabled={page * 24 >= total} onClick={() => setPage((p) => p + 1)}>
            Next
          </AdminButton>
        </div>
        {allowUpload && category ? (
          <p className="text-xs text-[var(--admin-text-secondary)]">
            Upload new assets from the Media library workspace; picker excludes archived assets.
          </p>
        ) : null}
        <AdminButton type="button" variant="secondary" onClick={() => onSelect(value)}>
          Keep current selection
        </AdminButton>
      </div>
    </AdminDialog>
  );
}