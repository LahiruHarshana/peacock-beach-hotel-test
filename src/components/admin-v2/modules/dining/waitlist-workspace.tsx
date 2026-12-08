"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";

type WaitRow = {
  _id: string;
  partySize: number;
  guestDisplayName?: string;
  status: string;
  version: number;
  arrivedAt: string;
};

export function WaitlistWorkspace() {
  const [rows, setRows] = useState<WaitRow[]>([]);
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState("");
  const [estimate, setEstimate] = useState<number | "">("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/dining/waitlist");
    const json = await res.json();
    if (!res.ok) return;
    setRows(
      (json.data.items as WaitRow[]).map((r) => ({
        ...r,
        _id: String(r._id),
        arrivedAt: String(r.arrivedAt),
      })),
    );
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function addParty() {
    const res = await fetch("/api/admin/dining/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partySize,
        guestDisplayName: guestName || undefined,
        estimatedWaitMinutes: estimate === "" ? undefined : estimate,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json?.error?.message ?? "Could not add party");
      return;
    }
    toast.success("Added to waitlist");
    setGuestName("");
    await load();
  }

  async function markNotified(id: string, version: number) {
    const res = await fetch(`/api/admin/dining/waitlist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version, status: "NOTIFIED" }),
    });
    if (!res.ok) {
      toast.error("Update failed");
      return;
    }
    await load();
  }

  return (
    <div className="space-y-8">
      <section className="max-w-md space-y-3 rounded-xl border border-[var(--admin-border)] p-4">
        <h2 className="text-sm font-semibold">Add waiting party</h2>
        <AdminInput type="number" min={1} value={partySize} onChange={(e) => setPartySize(Number(e.target.value))} />
        <AdminInput placeholder="Guest name (optional)" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
        <AdminInput
          type="number"
          placeholder="Estimated wait (minutes, staff-entered)"
          value={estimate}
          onChange={(e) => setEstimate(e.target.value === "" ? "" : Number(e.target.value))}
        />
        <AdminButton type="button" onClick={() => void addParty()}>
          Add to queue
        </AdminButton>
      </section>
      <section>
        <h2 className="text-base font-semibold">Queue</h2>
        <ul className="mt-3 space-y-2">
          {rows.map((row) => (
            <li key={row._id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--admin-border)] px-3 py-2 text-sm">
              <AdminStatusBadge status={row.status} />
              <span>
                {row.partySize} guests · {row.guestDisplayName ?? "Walk-in party"}
              </span>
              {row.status === "WAITING" ? (
                <AdminButton type="button" size="sm" variant="secondary" onClick={() => void markNotified(row._id, row.version)}>
                  Mark notified
                </AdminButton>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}