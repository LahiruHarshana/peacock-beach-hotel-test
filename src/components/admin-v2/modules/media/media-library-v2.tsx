"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { AdminMediaUploader } from "@/components/admin-v2/media/admin-media-uploader";
import { AdminEmptyState } from "@/components/admin-v2/feedback/admin-empty-state";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { MediaLibraryBulkToolbar } from "@/components/admin-v2/modules/media/media-library-bulk-toolbar";

type Asset = {
  id?: string;
  version?: number;
  archiveStatus?: string;
  publicId: string;
  secureUrl: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  resourceType?: string;
  createdAt?: string;
  originalSourcePath?: string;
  isExistingWebsiteAsset?: boolean;
  isProtected?: boolean;
};

type UsageReport = {
  publicId: string;
  referenceCount: number;
  references: Array<{ resourceType: string; resourceId: string; field: string }>;
  scanComplete: boolean;
  scanNotes: string[];
  deletionEligible: boolean;
  blockReason?: string;
};

function formatBytes(bytes?: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaLibrary({
  initial,
  collections = [],
}: {
  initial: Asset[];
  pageKey?: string;
  collections?: Array<{ id: string; name: string }>;
}) {
  const [assets, setAssets] = useState(initial);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selected, setSelected] = useState<Asset | null>(null);
  const [usage, setUsage] = useState<UsageReport | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const pageIds = useMemo(() => assets.map((a) => a.id).filter(Boolean) as string[], [assets]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const selectedBulk = assets
    .filter((a) => a.id && selectedIds.has(a.id))
    .map((a) => ({
      id: a.id!,
      version: a.version ?? 1,
      publicId: a.publicId,
      isProtected: a.isProtected || a.isExistingWebsiteAsset,
    }));

  function toggleSelect(id: string) {
    setSelectedIds((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectPage() {
    setSelectedIds((cur) => {
      const next = new Set(cur);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  async function copyId(publicId: string) {
    try {
      await navigator.clipboard.writeText(publicId);
      toast.success("Public ID copied.");
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  const loadUsage = useCallback(async (publicId: string) => {
    setUsageLoading(true);
    setUsage(null);
    try {
      const res = await fetch(`/api/admin/media/usage?publicId=${encodeURIComponent(publicId)}`);
      const json = await res.json();
      if (json.ok) setUsage(json.data as UsageReport);
      else toast.error(json.error?.message ?? "Could not load usage");
    } finally {
      setUsageLoading(false);
    }
  }, []);

  async function openDetail(asset: Asset) {
    setSelected(asset);
    await loadUsage(asset.publicId);
  }

  async function attemptDelete() {
    if (!selected || !usage?.deletionEligible) return;
    setDeleteBusy(true);
    const res = await fetch("/api/admin/media", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicId: selected.publicId }),
    });
    const json = await res.json();
    setDeleteBusy(false);
    setConfirmDelete(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Deletion blocked");
      await loadUsage(selected.publicId);
      return;
    }
    toast.success("Asset deleted (test namespace only)");
    setAssets((cur) => cur.filter((a) => a.publicId !== selected.publicId));
    setSelected(null);
    setUsage(null);
  }

  return (
    <div className="space-y-6">
      <AdminViewToggle
        value={view}
        onChange={setView}
        options={[
          { value: "grid", label: "Grid" },
          { value: "list", label: "List" },
        ]}
      />
      {selectedBulk.length > 0 ? (
        <MediaLibraryBulkToolbar
          selected={selectedBulk}
          collections={collections}
          onClear={() => setSelectedIds(new Set())}
          onComplete={() => window.location.reload()}
        />
      ) : null}
      <BulkSelectRow
        allPageSelected={allPageSelected}
        selectedCount={selectedIds.size}
        onTogglePage={toggleSelectPage}
      />
      <AdminMediaUploader
        category="general"
        onUploaded={(asset) =>
          setAssets((current) => [{ ...asset, resourceType: "image" }, ...current.filter((item) => item.publicId !== asset.publicId)])
        }
      />
      {assets.length === 0 ? (
        <AdminEmptyState icon={ImageIcon} title="No verified media" description="Upload an image to get started." />
      ) : view === "grid" ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => (
            <li
              key={asset.publicId}
              className="overflow-hidden rounded-xl bg-[var(--admin-surface)] text-sm ring-1 ring-[var(--admin-border)]"
            >
              {asset.id ? (
                <label className="flex items-center gap-2 border-b border-[var(--admin-border)] px-4 py-2 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(asset.id)}
                    onChange={() => toggleSelect(asset.id!)}
                    aria-label={`Select ${asset.publicId}`}
                  />
                  Select
                </label>
              ) : null}
              <button type="button" className="block w-full text-left" onClick={() => openDetail(asset)}>
                {asset.secureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset.secureUrl} alt="" className="h-44 w-full object-cover" />
                ) : null}
                <div className="space-y-2 p-4">
                  <p className="break-all text-xs leading-5 text-[var(--admin-text-secondary)]">{asset.publicId}</p>
                  {asset.isProtected || asset.isExistingWebsiteAsset ? (
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                      Original website asset · protected
                    </p>
                  ) : null}
                  <p className="text-xs text-[var(--admin-text-secondary)]">
                    {asset.resourceType ?? "image"} · {asset.format ?? "—"} · {formatBytes(asset.bytes)}
                  </p>
                </div>
              </button>
              <div className="flex flex-wrap gap-3 border-t border-[var(--admin-border)] px-4 py-2">
                {asset.id ? (
                  <Link
                    href={`/admin/media/${encodeURIComponent(asset.id)}`}
                    className="text-xs font-medium text-[var(--admin-primary)] underline-offset-2 hover:underline"
                  >
                    Open workspace
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => copyId(asset.publicId)}
                  className="text-xs font-medium text-[var(--admin-primary)] underline-offset-2 hover:underline"
                >
                  Copy reference
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-[var(--admin-border)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)] text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    aria-label="Select page"
                  />
                </th>
                <th className="px-4 py-3 font-medium">Preview</th>
                <th className="px-4 py-3 font-medium">Public ID</th>
                <th className="px-4 py-3 font-medium">Meta</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.publicId} className="border-b border-[var(--admin-border)] last:border-0">
                  <td className="px-4 py-3">
                    {asset.id ? (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(asset.id)}
                        onChange={() => toggleSelect(asset.id!)}
                        aria-label={`Select ${asset.publicId}`}
                      />
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    {asset.secureUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={asset.secureUrl} alt="" className="h-14 w-20 rounded object-cover" />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="max-w-xs break-all px-4 py-3 text-xs">{asset.publicId}</td>
                  <td className="px-4 py-3 text-xs text-[var(--admin-text-secondary)]">
                    {asset.format ?? "—"} · {formatBytes(asset.bytes)}
                  </td>
                  <td className="px-4 py-3 space-x-2">
                    {asset.id ? (
                      <Link
                        href={`/admin/media/${encodeURIComponent(asset.id)}`}
                        className="inline-flex items-center rounded-md bg-[var(--admin-surface-muted)] px-2.5 py-1 text-xs font-medium ring-1 ring-[var(--admin-border)]"
                      >
                        Workspace
                      </Link>
                    ) : null}
                    <AdminButton type="button" size="sm" variant="secondary" onClick={() => openDetail(asset)}>
                      Quick view
                    </AdminButton>
                    <button
                      type="button"
                      onClick={() => copyId(asset.publicId)}
                      className="text-xs font-medium text-[var(--admin-primary)] underline-offset-2 hover:underline"
                    >
                      Copy
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminDetailDrawer open={!!selected} onOpenChange={(o) => !o && (setSelected(null), setUsage(null))} title="Media asset">
        {selected ? (
          <div className="space-y-4 text-sm">
            {selected.secureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.secureUrl} alt="" className="max-h-64 w-full rounded-lg object-contain ring-1 ring-[var(--admin-border)]" />
            ) : null}
            <dl className="grid gap-2">
              <Row label="Public ID" value={selected.publicId} mono />
              <Row label="Resource type" value={selected.resourceType ?? "image"} />
              <Row label="Format" value={selected.format ?? "—"} />
              <Row label="Dimensions" value={selected.width && selected.height ? `${selected.width}×${selected.height}` : "—"} />
              <Row label="Size" value={formatBytes(selected.bytes)} />
              <Row label="Uploaded" value={selected.createdAt ? formatHotelDateTime(new Date(selected.createdAt)) : "—"} />
              {selected.originalSourcePath ? (
                <Row label="Original path" value={selected.originalSourcePath} mono />
              ) : null}
              {selected.isProtected ? (
                <Row label="Protection" value="Original website asset (deletion blocked)" />
              ) : null}
            </dl>
            <AdminButton type="button" variant="secondary" size="sm" onClick={() => copyId(selected.publicId)}>
              Copy reference
            </AdminButton>
            <section className="rounded-lg border border-[var(--admin-border)] p-3">
              <h3 className="text-sm font-semibold">Usage</h3>
              {usageLoading ? <p className="text-xs text-[var(--admin-text-secondary)]">Checking references…</p> : null}
              {usage ? (
                <>
                  <p className="mt-2 text-xs">
                    References: <strong>{usage.referenceCount}</strong> · Scan complete:{" "}
                    <strong>{usage.scanComplete ? "yes" : "no"}</strong>
                  </p>
                  {usage.scanNotes.map((note) => (
                    <p key={note} className="mt-1 text-xs text-[var(--admin-text-secondary)]">
                      {note}
                    </p>
                  ))}
                  {usage.references.length > 0 ? (
                    <ul className="mt-2 max-h-32 overflow-y-auto text-xs">
                      {usage.references.map((ref) => (
                        <li key={`${ref.resourceType}-${ref.resourceId}-${ref.field}`}>
                          {ref.resourceType} / {ref.resourceId} ({ref.field})
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">
                    {usage.deletionEligible
                      ? "Eligible for deletion in the test namespace (server re-checks on submit)."
                      : usage.blockReason ?? "Deletion disabled — references or incomplete scan."}
                  </p>
                  <AdminLoadingButton
                    type="button"
                    className="mt-3"
                    variant="danger"
                    size="sm"
                    loading={deleteBusy}
                    disabled={!usage.deletionEligible}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete asset
                  </AdminLoadingButton>
                </>
              ) : null}
            </section>
          </div>
        ) : null}
      </AdminDetailDrawer>
      <AdminConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete media asset?"
        description="Permanent deletion only applies to assets in the test namespace. Usage is re-checked on the server."
        confirmLabel="Delete"
        destructive
        onConfirm={attemptDelete}
      />
    </div>
  );
}

function BulkSelectRow({
  allPageSelected,
  selectedCount,
  onTogglePage,
}: {
  allPageSelected: boolean;
  selectedCount: number;
  onTogglePage: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--admin-text-secondary)]">
      <label className="inline-flex items-center gap-2">
        <input type="checkbox" checked={allPageSelected} onChange={onTogglePage} />
        Select current page
      </label>
      <span>{selectedCount} selected</span>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className={mono ? "break-all font-mono text-xs" : ""}>{value}</dd>
    </div>
  );
}