"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { StatusControl } from "@/components/admin/dining-desk";
import { formatMinutes } from "@/lib/dining/slots";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { ReservationAdminActions } from "@/components/admin-v2/modules/dining/reservation-admin-actions";

export type ReservationRow = {
  id: string;
  code: string;
  date: string;
  startMinutes: number;
  endMinutes: number;
  guestName: string;
  email: string;
  phone: string;
  guests: number;
  tableId: string;
  tableName: string;
  status: string;
  notes: string;
  orderCode?: string;
  version: number;
  createdAt: string;
};

const STATUSES = ["CONFIRMED", "SEATED", "COMPLETED", "NO_SHOW", "CANCELLED"];

export function ReservationsWorkspace({
  listRows,
  scheduleRows,
  calendarCounts,
  scheduleDate,
  tables,
}: {
  listRows: ReservationRow[];
  scheduleRows: ReservationRow[];
  calendarCounts: Array<{ date: string; count: number }>;
  scheduleDate: string;
  tables: Array<{ id: string; name: string; seats: number }>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as "list" | "schedule" | "calendar") || "list";
  const [selected, setSelected] = useState<ReservationRow | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  function setView(next: typeof view) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  function pickScheduleDate(date: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("scheduleDate", date);
    params.set("view", "schedule");
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <AdminViewToggle
        value={view}
        onChange={setView}
        options={[
          { value: "list", label: "List" },
          { value: "schedule", label: "Daily schedule" },
          { value: "calendar", label: "Weekly / monthly" },
        ]}
      />

      {view === "calendar" ? (
        <CalendarCounts counts={calendarCounts} onSelectDate={pickScheduleDate} />
      ) : null}

      {view === "schedule" ? (
        <div>
          <p className="mb-3 text-sm font-medium">Schedule for {scheduleDate}</p>
          <ScheduleList rows={scheduleRows} onSelect={setSelected} />
        </div>
      ) : null}

      {view === "list" ? (
        <AdminDataTable
          storageKey="reservations"
          rows={listRows}
          columns={[
            { id: "code", header: "Code", cell: (r) => <button type="button" className="font-medium hover:underline" onClick={() => setSelected(r)}>{r.code}</button> },
            { id: "guest", header: "Guest", cell: (r) => r.guestName },
            { id: "phone", header: "Phone", cell: (r) => r.phone },
            { id: "date", header: "Date", cell: (r) => r.date },
            { id: "time", header: "Time", cell: (r) => formatMinutes(r.startMinutes) },
            { id: "guests", header: "Guests", cell: (r) => String(r.guests) },
            { id: "table", header: "Table", cell: (r) => r.tableName },
            { id: "status", header: "Status", cell: (r) => <AdminStatusBadge status={r.status} /> },
            { id: "order", header: "Order", cell: (r) => r.orderCode ?? "—" },
          ]}
        />
      ) : null}

      <AdminDetailDrawer
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        title={selected?.code ?? "Reservation"}
        description={selected ? `${selected.date} ${formatMinutes(selected.startMinutes)}` : undefined}
        footer={
          selected ? (
            <div className="space-y-2">
              <ReservationAdminActions tables={tables} selected={selected} onClose={() => setSelected(null)} />
              <StatusControl id={selected.id} version={selected.version} status={selected.status} kind="reservations" options={STATUSES} />
              {selected.status === "CONFIRMED" ? (
                <button
                  type="button"
                  className="text-sm text-[var(--admin-error)] underline"
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancel reservation
                </button>
              ) : null}
            </div>
          ) : null
        }
      >
        {selected ? (
          <dl className="space-y-2 text-sm">
            <Row label="Guest" value={selected.guestName} />
            <Row label="Email" value={selected.email} />
            <Row label="Phone" value={selected.phone} />
            <Row label="Party" value={String(selected.guests)} />
            <Row label="Table" value={selected.tableName} />
            <Row label="Time" value={`${formatMinutes(selected.startMinutes)} – ${formatMinutes(selected.endMinutes)}`} />
            <LinkedOrders reservationId={selected.id} fallbackCode={selected.orderCode} />
            {selected.notes ? <Row label="Notes" value={selected.notes} /> : null}
            <Row label="Created" value={formatHotelDateTime(new Date(selected.createdAt))} />
          </dl>
        ) : null}
      </AdminDetailDrawer>

      <AdminConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel reservation?"
        description="This sets the reservation to CANCELLED if the API allows."
        confirmLabel="Set cancelled"
        destructive
        onConfirm={() => {
          setConfirmCancel(false);
          if (!selected) return;
          void fetch(`/api/admin/dining/reservations/${selected.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "CANCELLED", version: selected.version }),
          }).then(async (res) => {
            const json = await res.json();
            if (!json.ok) toast.error(json.error?.message ?? "Update failed");
            else {
              toast.success("Reservation cancelled");
              setSelected(null);
              router.refresh();
            }
          });
        }}
      />
    </div>
  );
}

function LinkedOrders({ reservationId, fallbackCode }: { reservationId: string; fallbackCode?: string }) {
  const [items, setItems] = useState<Array<{ id: string; code: string; total: number; currency: string; status: string }> | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/admin/dining/reservations/${reservationId}/orders`)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled && json.ok) setItems(json.data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [reservationId]);

  if (!items) return <Row label="Orders" value="Loading…" />;
  if (items.length === 0) return <Row label="Orders" value={fallbackCode ?? "—"} />;
  return (
    <div>
      <dt className="text-xs text-[var(--admin-text-secondary)]">Orders</dt>
      <dd className="mt-1 space-y-1">
        {items.map((order) => (
          <p key={order.id}>
            <a href={`/admin/dining/orders?q=${encodeURIComponent(order.code)}`} className="font-medium text-[var(--admin-primary)] hover:underline">
              {order.code}
            </a>{" "}
            · {order.currency} {order.total} · {order.status}
          </p>
        ))}
      </dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[var(--admin-text-secondary)]">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ScheduleList({ rows, onSelect }: { rows: ReservationRow[]; onSelect: (r: ReservationRow) => void }) {
  if (rows.length === 0) return <p className="text-sm text-[var(--admin-text-secondary)]">No reservations this day.</p>;
  return (
    <ul className="divide-y divide-[var(--admin-border)] rounded-xl ring-1 ring-[var(--admin-border)]">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <button type="button" onClick={() => onSelect(r)} className="text-left font-medium hover:underline">
            {formatMinutes(r.startMinutes)} — {r.tableName} — {r.guestName}
          </button>
          <AdminStatusBadge status={r.status} />
        </li>
      ))}
    </ul>
  );
}

function CalendarCounts({ counts, onSelectDate }: { counts: Array<{ date: string; count: number }>; onSelectDate: (d: string) => void }) {
  return (
    <div className="rounded-xl ring-1 ring-[var(--admin-border)]">
      <ul className="divide-y divide-[var(--admin-border)]">
        {counts.length === 0 ? (
          <li className="px-4 py-8 text-sm text-[var(--admin-text-secondary)]">No reservations in range.</li>
        ) : (
          counts.map((row) => (
            <li key={row.date} className="flex items-center justify-between px-4 py-3 text-sm">
              <button type="button" className="font-medium hover:underline" onClick={() => onSelectDate(row.date)}>
                {row.date}
              </button>
              <span className="text-[var(--admin-text-secondary)]">{row.count} reservations</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}