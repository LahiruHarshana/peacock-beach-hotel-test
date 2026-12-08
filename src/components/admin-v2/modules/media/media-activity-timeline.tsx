"use client";

import { useEffect, useState } from "react";
import { formatHotelDateTime } from "@/lib/admin/timezone";

type ActivityRow = {
  id: string;
  action: string;
  actorId: string;
  at: string;
  previousState?: string;
  newState?: string;
};

export function MediaActivityTimeline({ assetId }: { assetId: string }) {
  const [items, setItems] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const res = await fetch(`/api/admin/media/${encodeURIComponent(assetId)}/activities?limit=50`);
      const json = await res.json();
      if (cancelled) return;
      if (!json.ok) {
        setError(json.error?.message ?? "Could not load activity");
        setItems([]);
      } else {
        setItems(json.data.items as ActivityRow[]);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [assetId]);

  if (loading) return <p className="text-sm text-[var(--admin-text-secondary)]">Loading activity…</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (items.length === 0) return <p className="text-sm text-[var(--admin-text-secondary)]">No activity recorded yet.</p>;

  return (
    <ul className="space-y-2 text-sm">
      {items.map((row) => (
        <li key={row.id} className="rounded-lg bg-[var(--admin-surface-muted)] px-3 py-2">
          <p className="font-medium">{row.action}</p>
          <p className="text-xs text-[var(--admin-text-secondary)]">
            {formatHotelDateTime(new Date(row.at))} · actor {row.actorId.slice(-8)}
          </p>
          {row.previousState || row.newState ? (
            <p className="mt-1 text-xs font-mono break-all">
              {row.previousState ? `from ${row.previousState}` : ""}
              {row.newState ? ` → ${row.newState}` : ""}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}