"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { toast } from "sonner";

type FloorTable = {
  _id: string;
  name: string;
  seats: number;
  active: boolean;
  operationalStatus: string;
  upcomingReservationCount: number;
  activeSession?: { _id: string; guestCount: number; openedAt: string } | null;
};

export function DiningFloorPlanWorkspace() {
  const [logicalFloorView, setLogicalFloorView] = useState(true);
  const [tables, setTables] = useState<FloorTable[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/dining/floor-plan");
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Failed to load floor view");
      setLoading(false);
      return;
    }
    setLogicalFloorView(Boolean(json.data.logicalFloorView));
    setTables(
      (json.data.tables as Array<Record<string, unknown>>).map((row) => ({
        _id: String(row._id),
        name: String(row.name),
        seats: Number(row.seats),
        active: Boolean(row.active),
        operationalStatus: String(row.operationalStatus),
        upcomingReservationCount: Number(row.upcomingReservationCount ?? 0),
        activeSession: row.activeSession
          ? {
              _id: String((row.activeSession as { _id: unknown })._id),
              guestCount: Number((row.activeSession as { guestCount: unknown }).guestCount),
              openedAt: String((row.activeSession as { openedAt: unknown }).openedAt),
            }
          : null,
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function closeSession(sessionId: string) {
    const res = await fetch(`/api/admin/dining/sessions/${sessionId}/close`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Could not close session");
      return;
    }
    toast.success("Table session closed");
    await load();
  }

  if (loading) return <p className="text-sm text-[var(--admin-text-secondary)]">Loading logical floor view…</p>;

  return (
    <div className="space-y-4">
      {logicalFloorView ? (
        <p className="text-xs text-[var(--admin-text-secondary)]">
          Logical floor view — table positions are not inferred from physical hotel plans.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tables.map((table) => (
          <article key={table._id} className="rounded-xl border border-[var(--admin-border)] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">{table.name}</h3>
              <AdminStatusBadge status={table.operationalStatus} />
            </div>
            <p className="text-xs text-[var(--admin-text-secondary)]">
              Seats {table.seats}
              {table.upcomingReservationCount > 0 ? ` · ${table.upcomingReservationCount} upcoming reservation(s)` : ""}
            </p>
            {table.activeSession ? (
              <p className="text-sm">
                Seated: {table.activeSession.guestCount} guests
                <AdminButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  onClick={() => void closeSession(table.activeSession!._id)}
                >
                  Close session
                </AdminButton>
              </p>
            ) : (
              <p className="text-xs text-[var(--admin-text-secondary)]">No active seating session</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}