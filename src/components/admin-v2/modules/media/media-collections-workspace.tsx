"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type CollectionRow = {
  id: string;
  name: string;
  description?: string;
  slug: string;
  system?: boolean;
  protected?: boolean;
  version: number;
  assetCount?: number;
};

export function MediaCollectionsWorkspace({ initial }: { initial: CollectionRow[] }) {
  const [rows, setRows] = useState(initial);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = rows.filter(
    (row) => !q.trim() || row.name.toLowerCase().includes(q.toLowerCase()) || row.slug.includes(q.toLowerCase()),
  );

  async function createCollection() {
    setBusy(true);
    const res = await fetch("/api/admin/media/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description: description || undefined }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not create collection");
      return;
    }
    const created = json.data.collection as CollectionRow;
    setRows((cur) => [...cur, { ...created, assetCount: 0 }]);
    setName("");
    setDescription("");
    toast.success("Collection created");
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl ring-1 ring-[var(--admin-border)] p-4 space-y-3">
        <h2 className="text-sm font-semibold">Create collection</h2>
        <AdminInput placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <AdminInput placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        <AdminLoadingButton type="button" loading={busy} disabled={!name.trim()} onClick={createCollection}>
          Create
        </AdminLoadingButton>
      </section>
      <AdminInput placeholder="Search collections" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" />
      <ul className="grid gap-3 md:grid-cols-2">
        {filtered.map((row) => (
          <li key={row.id} className="rounded-xl border border-[var(--admin-border)] p-4">
            <p className="font-semibold">{row.name}</p>
            {row.description ? <p className="mt-1 text-sm text-[var(--admin-text-secondary)]">{row.description}</p> : null}
            <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">
              {row.assetCount ?? 0} assets · {row.system ? "System" : "Custom"}
              {row.protected ? " · Protected" : ""}
            </p>
            <Link href={`/admin/media/collections/${encodeURIComponent(row.id)}`} className="mt-3 inline-block text-sm text-[var(--admin-primary)] underline">
              Manage
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}