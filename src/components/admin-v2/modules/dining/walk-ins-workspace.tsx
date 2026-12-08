"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

type TableRow = { id: string; name: string; seats: number; active: boolean };

export function WalkInsWorkspace() {
  const [tables, setTables] = useState<TableRow[]>([]);
  const [tableId, setTableId] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [busy, setBusy] = useState(false);

  const loadTables = useCallback(async () => {
    const res = await fetch("/api/admin/dining/tables");
    const json = await res.json();
    if (!res.ok) return;
    const list = (json.data?.tables ?? []) as Array<{ _id: string; name: string; seats: number; active: boolean }>;
    setTables(
      list
        .filter((t) => t.active)
        .map((t) => ({ id: String(t._id), name: t.name, seats: t.seats, active: t.active })),
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void loadTables();
  }, [loadTables]);

  async function registerWalkIn() {
    if (!tableId) {
      toast.error("Select a table");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/dining/walk-ins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableId,
          guestCount,
          guestDisplayName: guestName || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Walk-in failed");
      toast.success("Walk-in seated");
      setGuestName("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Walk-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md space-y-4">
      <label className="block text-sm">
        Table
        <select
          className="mt-1 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-sm"
          value={tableId}
          onChange={(e) => setTableId(e.target.value)}
        >
          <option value="">Select…</option>
          {tables.map((table) => (
            <option key={table.id} value={table.id}>
              {table.name} ({table.seats} seats)
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Party size
        <AdminInput type="number" min={1} value={guestCount} onChange={(e) => setGuestCount(Number(e.target.value))} />
      </label>
      <label className="block text-sm">
        Guest name (optional)
        <AdminInput value={guestName} onChange={(e) => setGuestName(e.target.value)} />
      </label>
      <AdminButton type="button" disabled={busy} onClick={() => void registerWalkIn()}>
        Start seating session
      </AdminButton>
    </div>
  );
}