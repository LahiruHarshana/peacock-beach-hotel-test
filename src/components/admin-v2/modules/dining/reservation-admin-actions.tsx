"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AdminDialog } from "@/components/admin-v2/dialogs/admin-dialog";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { formatMinutes } from "@/lib/dining/slots";
import type { ReservationRow } from "@/components/admin-v2/modules/dining/reservations-workspace";

type TableOption = { id: string; name: string; seats: number };

type SlotOption = { time: string; tableId: string; tableName: string };

export function ReservationAdminActions({
  tables,
  selected,
  onClose,
}: {
  tables: TableOption[];
  selected: ReservationRow | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activities, setActivities] = useState<Array<{ action: string; at: string; actorId: string }>>([]);

  async function loadActivities(id: string) {
    const res = await fetch(`/api/admin/dining/reservations/${id}/activities`);
    const json = await res.json();
    if (json.ok) {
      setActivities(
        (json.data.items as Array<{ action: string; at: string; actorId: string }>).map((item) => ({
          ...item,
          at: new Date(item.at).toISOString(),
        })),
      );
    }
  }

  useEffect(() => {
    if (!selected) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load timeline for open drawer
    void loadActivities(selected.id);
  }, [selected]);

  async function submitCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const payload = {
      guestName: String(data.get("guestName")),
      email: String(data.get("email")),
      phone: String(data.get("phone")),
      date: String(data.get("date")),
      time: String(data.get("time")),
      guests: Number(data.get("guests")),
      tableId: String(data.get("tableId")),
      notes: String(data.get("notes") ?? ""),
      locale: "en",
    };
    const res = await fetch("/api/admin/dining/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Could not create reservation");
      return;
    }
    toast.success(`Reservation ${json.data.code} created`);
    setCreateOpen(false);
    router.refresh();
  }

  async function submitReschedule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const payload = {
      version: selected.version,
      date: String(data.get("date")),
      time: String(data.get("time")),
      tableId: String(data.get("tableId") || selected.tableId),
    };
    const res = await fetch(`/api/admin/dining/reservations/${selected.id}/reschedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) {
      toast.error(json.error?.message ?? "Reschedule failed");
      return;
    }
    toast.success("Reservation rescheduled");
    setRescheduleOpen(false);
    onClose();
    router.refresh();
  }

  async function checkInOnly() {
    if (!selected) return;
    setBusy(true);
    const res = await fetch(`/api/admin/dining/reservations/${selected.id}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: selected.version, tableId: selected.tableId }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) toast.error(json.error?.message ?? "Check-in failed");
    else {
      toast.success("Guest checked in");
      router.refresh();
    }
  }

  async function checkInAndSeat() {
    if (!selected) return;
    setBusy(true);
    const res = await fetch(`/api/admin/dining/reservations/${selected.id}/check-in-and-seat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: selected.version, tableId: selected.tableId }),
    });
    const json = await res.json();
    setBusy(false);
    if (!json.ok) toast.error(json.error?.message ?? "Check-in and seat failed");
    else {
      toast.success("Guest seated");
      onClose();
      router.refresh();
    }
  }

  return (
    <>
      {!selected ? (
        <AdminButton type="button" size="sm" onClick={() => setCreateOpen(true)}>
          New reservation
        </AdminButton>
      ) : null}

      {selected ? (
        <div className="flex flex-wrap gap-2">
          {selected.status === "CONFIRMED" ? (
            <>
              <AdminLoadingButton type="button" size="sm" loading={busy} onClick={checkInOnly}>
                Record arrival
              </AdminLoadingButton>
              <AdminLoadingButton type="button" size="sm" variant="secondary" loading={busy} onClick={checkInAndSeat}>
                Check in &amp; seat
              </AdminLoadingButton>
              <AdminButton type="button" size="sm" variant="ghost" onClick={() => setRescheduleOpen(true)}>
                Reschedule
              </AdminButton>
            </>
          ) : null}
        </div>
      ) : null}

      {selected && activities.length > 0 ? (
        <div className="mt-4 rounded-lg border border-[var(--admin-border)] p-3">
          <p className="mb-2 text-xs font-medium text-[var(--admin-text-secondary)]">Activity timeline</p>
          <ul className="space-y-1 text-xs">
            {activities.map((item, index) => (
              <li key={`${item.action}-${index}`}>
                {item.action} · {item.actorId} · {new Date(item.at).toLocaleString()}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <AdminDialog open={createOpen} onOpenChange={setCreateOpen} title="Create reservation" className="max-w-lg">
        <CreateReservationForm tables={tables} busy={busy} onSubmit={submitCreate} />
      </AdminDialog>

      <AdminDialog open={rescheduleOpen} onOpenChange={setRescheduleOpen} title="Reschedule reservation" className="max-w-lg">
        {selected ? (
          <form onSubmit={submitReschedule} className="space-y-3">
            <AdminInput name="date" type="date" defaultValue={selected.date} required />
            <AdminInput name="time" type="time" defaultValue={formatMinutes(selected.startMinutes)} required />
            <select name="tableId" defaultValue={selected.tableId} className="h-10 w-full rounded-lg border px-3 text-sm">
              {tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.name} ({table.seats} seats)
                </option>
              ))}
            </select>
            <AdminLoadingButton type="submit" loading={busy}>
              Save reschedule
            </AdminLoadingButton>
          </form>
        ) : null}
      </AdminDialog>
    </>
  );
}

function CreateReservationForm({
  tables,
  busy,
  onSubmit,
}: {
  tables: TableOption[];
  busy: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  const [slots, setSlots] = useState<SlotOption[]>([]);

  async function refreshSlots(nextDate: string, nextGuests: number) {
    if (!nextDate) return;
    const res = await fetch(`/api/dining/availability?date=${nextDate}&guests=${nextGuests}`);
    const json = await res.json();
    if (!json.ok) return;
    const parsed: SlotOption[] = [];
    for (const slot of json.data.slots as Array<{ time: string; tables: Array<{ tableId: string; name: string }> }>) {
      for (const table of slot.tables) {
        parsed.push({ time: slot.time, tableId: table.tableId, tableName: table.name });
      }
    }
    setSlots(parsed);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <AdminInput name="guestName" placeholder="Guest name" required />
      <AdminInput name="email" type="email" placeholder="Email" required />
      <AdminInput name="phone" placeholder="Phone" required />
      <AdminInput
        name="date"
        type="date"
        required
        value={date}
        onChange={(e) => {
          setDate(e.target.value);
          void refreshSlots(e.target.value, guests);
        }}
      />
      <AdminInput
        name="guests"
        type="number"
        min={1}
        max={30}
        value={guests}
        onChange={(e) => {
          const value = Number(e.target.value);
          setGuests(value);
          void refreshSlots(date, value);
        }}
      />
      <select name="time" required className="h-10 w-full rounded-lg border px-3 text-sm">
        <option value="">Select time</option>
        {slots.map((slot) => (
          <option key={`${slot.time}-${slot.tableId}`} value={slot.time}>
            {slot.time} — {slot.tableName}
          </option>
        ))}
      </select>
      <select name="tableId" required className="h-10 w-full rounded-lg border px-3 text-sm">
        <option value="">Select table</option>
        {tables.map((table) => (
          <option key={table.id} value={table.id}>
            {table.name} ({table.seats})
          </option>
        ))}
      </select>
      <AdminInput name="notes" placeholder="Notes (optional)" />
      <AdminLoadingButton type="submit" loading={busy}>
        Create reservation
      </AdminLoadingButton>
    </form>
  );
}