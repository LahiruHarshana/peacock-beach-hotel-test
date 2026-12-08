import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { ReservationsWorkspace, type ReservationRow } from "@/components/admin-v2/modules/dining/reservations-workspace";
import { ReservationCreateToolbar } from "@/components/admin-v2/modules/dining/reservation-create-toolbar";
import { hotelTodayDateString } from "@/lib/admin/timezone";
import {
  listReservationsForScheduleDate,
  listReservationsQuery,
  listTables,
  reservationCountsByDate,
  type ReservationStatus,
} from "@/server/repositories/dining";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toRow(r: Awaited<ReturnType<typeof listReservationsQuery>>["items"][number]): ReservationRow {
  return {
    id: String(r._id),
    code: r.code,
    date: r.date,
    startMinutes: r.startMinutes,
    endMinutes: r.endMinutes,
    guestName: r.guestName,
    email: r.email,
    phone: r.phone,
    guests: r.guests,
    tableId: r.tableId,
    tableName: r.tableName,
    status: r.status,
    notes: r.notes,
    orderCode: r.orderCode,
    version: r.version,
    createdAt: r.createdAt.toISOString(),
  };
}

function monthBounds(dateStr: string) {
  const [y, m] = dateStr.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const last = new Date(y!, m!, 0).getDate();
  const to = `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to };
}

export default async function AdminReservationsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 30;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "ALL";
  const tableId = (Array.isArray(sp.tableId) ? sp.tableId[0] : sp.tableId) ?? "";
  const guests = Number(Array.isArray(sp.guests) ? sp.guests[0] : sp.guests) || undefined;
  const scheduleDate = (Array.isArray(sp.scheduleDate) ? sp.scheduleDate[0] : sp.scheduleDate) ?? hotelTodayDateString();
  const from = (Array.isArray(sp.from) ? sp.from[0] : sp.from) ?? monthBounds(scheduleDate).from;
  const to = (Array.isArray(sp.to) ? sp.to[0] : sp.to) ?? monthBounds(scheduleDate).to;

  const today = hotelTodayDateString();

  const [listResult, scheduleItems, countRows, tables] = await Promise.all([
    listReservationsQuery({
      page,
      pageSize,
      q,
      status: status === "ALL" ? "ALL" : (status as ReservationStatus),
      tableId: tableId || undefined,
      from,
      to,
      guests,
    }),
    listReservationsForScheduleDate(scheduleDate),
    reservationCountsByDate(from, to),
    listTables(),
  ]);

  const todayCount = countRows.find((c) => c._id === today)?.count ?? 0;

  const listRows = listResult.items.map(toRow);
  const scheduleRows = scheduleItems.map(toRow);
  const calendarCounts = countRows.map((c) => ({ date: c._id, count: c.count }));

  return (
    <AdminPage title="Reservations" lede="Confirmed reservations hold a table for the seating length.">
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Today ({today})</p>
            <p className="text-2xl font-semibold">{todayCount}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Matching list</p>
            <p className="text-2xl font-semibold">{listResult.total}</p>
          </AdminCardBody>
        </AdminCard>
      </div>
      <ReservationCreateToolbar
        tables={tables.filter((t) => t.active).map((t) => ({ id: String(t._id), name: t.name, seats: t.seats }))}
      />
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search code, guest, or table…"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [{ value: "ALL", label: "All" }, ...STATUSES.map((s) => ({ value: s, label: s }))],
            },
            {
              name: "tableId",
              label: "Table",
              value: tableId || "ALL",
              options: [
                { value: "ALL", label: "All tables" },
                ...tables.map((t) => ({ value: String(t._id), label: t.name })),
              ],
            },
            {
              name: "guests",
              label: "Party size",
              value: guests ? String(guests) : "ALL",
              options: [
                { value: "ALL", label: "Any size" },
                ...[2, 4, 6, 8, 10, 12].map((n) => ({ value: String(n), label: `${n} guests` })),
              ],
            },
          ]}
        />
      </Suspense>
      <ReservationsWorkspace
        listRows={listRows}
        scheduleRows={scheduleRows}
        calendarCounts={calendarCounts}
        scheduleDate={scheduleDate}
        tables={tables.filter((t) => t.active).map((t) => ({ id: String(t._id), name: t.name, seats: t.seats }))}
      />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={listResult.pageSize} total={listResult.total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}

const STATUSES = ["CONFIRMED", "SEATED", "COMPLETED", "NO_SHOW", "CANCELLED"];