"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { MediaActivityTimeline } from "@/components/admin-v2/modules/media/media-activity-timeline";

type AssetDetail = {
  id: string;
  publicId: string;
  secureUrl?: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  resourceType?: string;
  originalSourcePath?: string;
  originalFileName?: string;
  displayName?: string;
  description?: string;
  tags?: string[];
  collectionIds?: string[];
  altText?: { en?: string; ru?: string };
  checksum?: string;
  isProtected?: boolean;
  isExistingWebsiteAsset?: boolean;
  archiveStatus?: string;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
};

type UsageReport = {
  referenceCount: number;
  scanComplete: boolean;
  scanNotes: string[];
  references: Array<{ resourceType: string; resourceId: string; field: string }>;
};

export function MediaAssetDetail({
  initial,
  usage,
}: {
  initial: AssetDetail;
  usage: UsageReport | null;
}) {
  const [asset, setAsset] = useState(initial);
  const [displayName, setDisplayName] = useState(asset.displayName ?? "");
  const [description, setDescription] = useState(asset.description ?? "");
  const [tagsText, setTagsText] = useState((asset.tags ?? []).join(", "));
  const [altEn, setAltEn] = useState(asset.altText?.en ?? "");
  const [altRu, setAltRu] = useState(asset.altText?.ru ?? "");
  const [saving, setSaving] = useState(false);

  async function saveMetadata() {
    setSaving(true);
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = await fetch(`/api/admin/media/${encodeURIComponent(asset.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: asset.version ?? 1,
        displayName: displayName || undefined,
        description: description || undefined,
        tags,
        altText: { en: altEn || undefined, ru: altRu || undefined },
      }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not save metadata");
      return;
    }
    const saved = json.data.asset as AssetDetail;
    setAsset((cur) => ({ ...cur, ...saved, id: String(saved.id ?? cur.id) }));
    toast.success("Metadata saved.");
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
      <div className="space-y-6">
        <MediaPreview secureUrl={asset.secureUrl} publicId={asset.publicId} />
        <section className="rounded-xl ring-1 ring-[var(--admin-border)] p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--admin-text)]">Technical metadata</h2>
          <dl className="grid gap-2 text-sm">
            <Meta label="Asset ID" value={asset.id} mono />
            <Meta label="Public ID" value={asset.publicId} mono />
            <Meta label="Resource type" value={asset.resourceType ?? "image"} />
            <Meta label="Format" value={asset.format ?? "—"} />
            <Meta label="Dimensions" value={asset.width && asset.height ? `${asset.width}×${asset.height}` : "—"} />
            <Meta label="File size" value={asset.bytes ? `${asset.bytes} bytes` : "—"} />
            <Meta label="Checksum" value={asset.checksum ?? "—"} mono />
            <Meta label="Original path" value={asset.originalSourcePath ?? "—"} mono />
            <Meta label="Protection" value={asset.isProtected || asset.isExistingWebsiteAsset ? "Protected original" : "Standard"} />
            <Meta label="Archive" value={asset.archiveStatus ?? "ACTIVE"} />
          </dl>
        </section>
        {usage ? (
          <section className="rounded-xl ring-1 ring-[var(--admin-border)] p-4">
            <h2 className="mb-3 text-sm font-semibold text-[var(--admin-text)]">Usage</h2>
            <p className="text-sm text-[var(--admin-text-secondary)]">
              {usage.scanComplete ? `${usage.referenceCount} reference(s) found` : "Reference scan incomplete"}
            </p>
            {usage.references.length > 0 ? (
              <ul className="mt-3 space-y-2 text-xs">
                {usage.references.map((ref, i) => (
                  <li key={`${ref.resourceType}-${ref.resourceId}-${i}`} className="rounded bg-[var(--admin-surface-muted)] px-3 py-2">
                    {ref.resourceType} · {ref.field} · {ref.resourceId}
                  </li>
                ))}
              </ul>
            ) : null}
            {usage.scanNotes.length > 0 ? (
              <ul className="mt-2 list-disc pl-5 text-xs text-[var(--admin-text-secondary)]">
                {usage.scanNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
        <section className="rounded-xl ring-1 ring-[var(--admin-border)] p-4">
          <h2 className="mb-3 text-sm font-semibold text-[var(--admin-text)]">Activity</h2>
          <MediaActivityTimeline assetId={asset.id} />
        </section>
      </div>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/media" className="text-sm text-[var(--admin-primary)] underline-offset-2 hover:underline">
            ← Back to library
          </Link>
          <Link
            href={`/admin/media/usage?publicId=${encodeURIComponent(asset.publicId)}`}
            className="text-sm text-[var(--admin-primary)] underline-offset-2 hover:underline"
          >
            Usage workspace
          </Link>
        </div>
        <section className="rounded-xl ring-1 ring-[var(--admin-border)] p-4 space-y-3">
          <h2 className="text-sm font-semibold">Organizational metadata</h2>
          <label className="block text-xs font-medium">
            Display name
            <input
              className="admin-input mt-1 w-full"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>
          <label className="block text-xs font-medium">
            Description
            <textarea
              className="admin-input mt-1 w-full min-h-[80px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className="block text-xs font-medium">
            Tags (comma separated)
            <input className="admin-input mt-1 w-full" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
          </label>
          <label className="block text-xs font-medium">
            Alt text (EN)
            <input className="admin-input mt-1 w-full" value={altEn} onChange={(e) => setAltEn(e.target.value)} />
          </label>
          <label className="block text-xs font-medium">
            Alt text (RU)
            <input className="admin-input mt-1 w-full" value={altRu} onChange={(e) => setAltRu(e.target.value)} />
          </label>
          <p className="text-[11px] text-[var(--admin-text-secondary)]">
            Metadata edits do not automatically change public website rendering for protected originals.
          </p>
          <AdminLoadingButton type="button" loading={saving} onClick={saveMetadata}>
            Save metadata
          </AdminLoadingButton>
        </section>
        <p className="text-xs text-[var(--admin-text-secondary)]">
          Uploaded {asset.createdAt ? formatHotelDateTime(new Date(asset.createdAt)) : "—"}
          {asset.updatedAt ? ` · Updated ${formatHotelDateTime(new Date(asset.updatedAt))}` : ""}
        </p>
      </div>
    </div>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-2">
      <dt className="text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className={mono ? "break-all font-mono text-xs" : ""}>{value}</dd>
    </div>
  );
}

function MediaPreview({ secureUrl, publicId }: { secureUrl?: string; publicId: string }) {
  return secureUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={secureUrl}
      alt={publicId}
      className="max-h-[480px] w-full rounded-xl object-contain ring-1 ring-[var(--admin-border)] bg-[var(--admin-surface-muted)]"
    />
  ) : (
    <div className="flex h-48 items-center justify-center rounded-xl ring-1 ring-[var(--admin-border)] text-sm text-[var(--admin-text-secondary)]">
      No preview URL on record
    </div>
  );
}