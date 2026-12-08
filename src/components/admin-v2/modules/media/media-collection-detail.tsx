"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

export function MediaCollectionDetail({
  collection,
  assets,
}: {
  collection: {
    id: string;
    name: string;
    description?: string;
    version: number;
    protected?: boolean;
    system?: boolean;
  };
  assets: Array<{ id: string; publicId: string; secureUrl?: string }>;
}) {
  const [name, setName] = useState(collection.name);
  const [description, setDescription] = useState(collection.description ?? "");
  const [version, setVersion] = useState(collection.version);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (collection.protected) return;
    setSaving(true);
    const res = await fetch(`/api/admin/media/collections/${encodeURIComponent(collection.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, name, description }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Save failed");
      return;
    }
    setVersion(json.data.collection.version);
    toast.success("Collection updated");
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/media/collections" className="text-sm text-[var(--admin-primary)] underline">
        ← Collections
      </Link>
      {!collection.protected ? (
        <section className="space-y-3 rounded-xl ring-1 ring-[var(--admin-border)] p-4">
          <AdminInput value={name} onChange={(e) => setName(e.target.value)} />
          <AdminInput value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
          <AdminLoadingButton type="button" loading={saving} onClick={save}>
            Save
          </AdminLoadingButton>
        </section>
      ) : (
        <p className="text-sm text-amber-800">Protected system collection — name cannot be edited.</p>
      )}
      <section>
        <h2 className="mb-3 text-sm font-semibold">{assets.length} assets in collection</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => (
            <li key={asset.id} className="rounded-lg ring-1 ring-[var(--admin-border)] p-2">
              {asset.secureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset.secureUrl} alt="" className="mb-2 h-28 w-full rounded object-cover" />
              ) : null}
              <Link href={`/admin/media/${asset.id}`} className="text-xs font-mono text-[var(--admin-primary)] underline">
                {asset.publicId}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}