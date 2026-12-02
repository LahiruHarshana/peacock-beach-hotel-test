"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type Gap = {
  entityKey: string;
  entityType: string;
  title: string;
  field: string;
  missingLocales: string[];
};

type EntityRow = {
  entityKey: string;
  entityType: string;
  title: string;
  fields: Array<{ key: string; en: string; ru: string; complete: boolean }>;
};

export function ContentTranslationsWorkspace() {
  const router = useRouter();
  const [entities, setEntities] = useState<EntityRow[]>([]);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [missingOnly, setMissingOnly] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (type) params.set("type", type);
      if (missingOnly) params.set("missingOnly", "1");
      const res = await fetch(`/api/admin/content/translations?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed");
      setEntities(json.data.entities ?? []);
      setGaps(json.data.gaps ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [q, type, missingOnly]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- filter refresh
    void load();
  }, [load]);

  async function createDraft(entityKey: string) {
    setCreating(entityKey);
    try {
      const res = await fetch("/api/admin/content/translations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed");
      const id = String(json.data.draft._id);
      toast.success("Translation draft created");
      router.push(`/admin/content/drafts/${id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed");
    } finally {
      setCreating(null);
    }
  }

  const completeCount = entities.filter((e) => e.fields.every((f) => f.complete)).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--admin-text-secondary)]">
        Database EN/RU fields only. <code className="text-xs">messages/*.json</code> stays read-only. Edits go through content drafts.
      </p>
      <p className="text-sm">
        Completeness: {completeCount}/{entities.length} entities fully bilingual · {gaps.length} missing field locale{gaps.length === 1 ? "" : "s"}
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-[10rem] flex-1 rounded border border-[var(--admin-border)] px-2 py-1 text-sm"
          placeholder="Search…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="rounded border border-[var(--admin-border)] px-2 py-1 text-sm" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          <option value="room">Rooms</option>
          <option value="event">Events</option>
          <option value="menu_item">Menu</option>
          <option value="site_settings">Settings</option>
        </select>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} />
          Missing only
        </label>
        <AdminButton type="button" size="sm" variant="secondary" onClick={() => void load()}>
          Refresh
        </AdminButton>
      </div>
      {loading ? <p className="text-sm">Loading…</p> : null}
      <ul className="space-y-3">
        {entities.map((row) => (
          <li key={row.entityKey} className="rounded-xl border border-[var(--admin-border)] p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-medium">{row.title}</p>
                <p className="font-mono text-xs text-[var(--admin-text-secondary)]">{row.entityKey}</p>
              </div>
              <AdminLoadingButton loading={creating === row.entityKey} type="button" size="sm" onClick={() => void createDraft(row.entityKey)}>
                Create translation draft
              </AdminLoadingButton>
            </div>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {row.fields.map((field) => (
                <li key={field.key} className="rounded-lg bg-[var(--admin-surface-muted)] p-2 text-xs">
                  <p className="font-medium">{field.key}</p>
                  <p className={field.complete ? "text-[var(--admin-success)]" : "text-[var(--admin-warning)]"}>
                    {field.complete ? "EN + RU" : "Incomplete"}
                  </p>
                  <p className="truncate text-[var(--admin-text-secondary)]">EN: {field.en || "—"}</p>
                  <p className="truncate text-[var(--admin-text-secondary)]">RU: {field.ru || "—"}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {!loading && entities.length === 0 ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">No matching entities.</p>
      ) : null}
      {gaps.length > 0 ? (
        <div className="rounded-lg border border-dashed border-[var(--admin-border)] p-3 text-xs text-[var(--admin-text-secondary)]">
          <p className="font-medium text-sm text-[var(--admin-text-primary)]">Missing translations</p>
          <ul className="mt-2 space-y-1">
            {gaps.slice(0, 12).map((gap) => (
              <li key={`${gap.entityKey}-${gap.field}`}>
                {gap.title} · {gap.field} · missing {gap.missingLocales.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="text-xs">
        <Link href="/admin/content/drafts" className="text-[var(--admin-primary)] underline">
          View all drafts
        </Link>
      </p>
    </div>
  );
}