"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type ArchiveAsset = {
  id: string;
  publicId: string;
  secureUrl?: string;
  version: number;
  isProtected?: boolean;
};

export function MediaArchiveWorkspace({ initial }: { initial: ArchiveAsset[] }) {
  const [rows, setRows] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function restore(asset: ArchiveAsset) {
    setBusyId(asset.id);
    const res = await fetch(`/api/admin/media/${encodeURIComponent(asset.id)}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: asset.version }),
    });
    const json = await res.json();
    setBusyId(null);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Restore failed");
      return;
    }
    setRows((cur) => cur.filter((row) => row.id !== asset.id));
    toast.success("Asset restored");
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--admin-text-secondary)]">
        Archive is metadata-only. Cloudinary files are not deleted. Eligible archive requires zero references and complete
        scan — use the library bulk toolbar to archive active assets.
      </p>
      {rows.length === 0 ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">No archived assets.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((asset) => (
            <li key={asset.id} className="rounded-xl ring-1 ring-[var(--admin-border)] p-3">
              {asset.secureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset.secureUrl} alt="" className="mb-2 h-28 w-full rounded object-cover" />
              ) : null}
              <p className="text-xs font-mono break-all">{asset.publicId}</p>
              <Link href={`/admin/media/${asset.id}`} className="text-xs text-[var(--admin-primary)] underline">
                Details
              </Link>
              <AdminLoadingButton
                type="button"
                size="sm"
                className="mt-2"
                loading={busyId === asset.id}
                onClick={() => restore(asset)}
              >
                Restore
              </AdminLoadingButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}