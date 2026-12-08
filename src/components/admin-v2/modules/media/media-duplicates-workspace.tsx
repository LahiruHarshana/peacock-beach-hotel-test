"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

type DupAsset = {
  id?: string;
  publicId: string;
  secureUrl?: string;
  checksum?: string;
  bytes?: number;
  width?: number;
  height?: number;
  isProtected?: boolean;
  originalFileName?: string;
};

type DupGroup = { checksum: string; assets: DupAsset[] };

export function MediaDuplicatesWorkspace({ initial }: { initial: DupGroup[] }) {
  const groups = initial;
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<"all" | "unreviewed">("all");

  async function saveNote(checksum: string) {
    const note = notes[checksum]?.trim();
    if (!note) return;
    const res = await fetch("/api/admin/media/duplicates/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checksum, note }),
    });
    const json = await res.json();
    if (!json.ok) toast.error(json.error?.message ?? "Could not save note");
    else toast.success("Review note saved");
  }

  const visible =
    filter === "unreviewed"
      ? groups.filter((group) => !notes[group.checksum])
      : groups;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <AdminButton type="button" size="sm" variant={filter === "all" ? "primary" : "secondary"} onClick={() => setFilter("all")}>
          All groups
        </AdminButton>
        <AdminButton
          type="button"
          size="sm"
          variant={filter === "unreviewed" ? "primary" : "secondary"}
          onClick={() => setFilter("unreviewed")}
        >
          Unreviewed
        </AdminButton>
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">No duplicate groups to review.</p>
      ) : (
        <ul className="space-y-6">
          {visible.map((group) => (
            <li key={group.checksum} className="rounded-xl border border-[var(--admin-border)] p-4">
              <p className="font-mono text-xs break-all">SHA-256: {group.checksum}</p>
              <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">Exact binary duplicates — automatic merge disabled.</p>
              <DupGrid assets={group.assets} />
              <div className="mt-4 space-y-2">
                <AdminInput
                  placeholder="Review annotation"
                  value={notes[group.checksum] ?? ""}
                  onChange={(e) => setNotes((cur) => ({ ...cur, [group.checksum]: e.target.value }))}
                />
                <AdminButton type="button" size="sm" onClick={() => saveNote(group.checksum)}>
                  Save review note
                </AdminButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DupGrid({ assets }: { assets: DupAsset[] }) {
  return (
    <ul className="mt-4 grid gap-3 md:grid-cols-2">
      {assets.map((asset) => (
        <li key={asset.publicId} className="rounded-lg ring-1 ring-[var(--admin-border)] p-2">
          {asset.secureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset.secureUrl} alt="" className="mb-2 h-32 w-full rounded object-cover" />
          ) : null}
          <p className="text-xs font-mono break-all">{asset.publicId}</p>
          <p className="text-xs text-[var(--admin-text-secondary)]">
            {asset.originalFileName ?? "—"} · {asset.bytes ?? "—"} bytes ·{" "}
            {asset.width && asset.height ? `${asset.width}×${asset.height}` : "—"}
          </p>
          {asset.isProtected ? <p className="text-[10px] uppercase text-amber-800">Protected</p> : null}
          {asset.id ? (
            <Link href={`/admin/media/${asset.id}`} className="text-xs text-[var(--admin-primary)] underline">
              Open asset
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}