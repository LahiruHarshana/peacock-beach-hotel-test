"use client";

import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { useState } from "react";
import { EventDeleteButton } from "@/components/admin/event-delete-button";

export type EventRow = {
  id: string;
  slug: string;
  titleEn: string;
  startAt: string;
  endAt: string;
  status: string;
  version: number;
};

export type CalendarEvent = {
  id: string;
  slug: string;
  titleEn: string;
  startAt: string;
  endAt: string;
  status: string;
};

export function EventsListWorkspace({ tableRows, calendarEvents }: { tableRows: EventRow[]; calendarEvents: CalendarEvent[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as "list" | "calendar") || "list";
  const [selected, setSelected] = useState<CalendarEvent | null>(null);

  function setView(next: "list" | "calendar") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <AdminViewToggle
        value={view}
        onChange={setView}
        options={[
          { value: "list", label: "List" },
          { value: "calendar", label: "Calendar" },
        ]}
      />
      {view === "calendar" ? (
        <CalendarMonth events={calendarEvents} onSelect={setSelected} />
      ) : (
        <AdminDataTable
          storageKey="events"
          rows={tableRows}
          columns={[
            {
              id: "slug",
              header: "Slug",
              cell: (e) => (
                <Link href={`/admin/events/${e.id}`} className="font-medium hover:underline">
                  {e.slug}
                </Link>
              ),
            },
            { id: "title", header: "Title", cell: (e) => e.titleEn },
            {
              id: "schedule",
              header: "Schedule",
              cell: (e) => (
                <span className="text-[var(--admin-text-secondary)]">
                  {formatHotelDateTime(new Date(e.startAt))} — {formatHotelDateTime(new Date(e.endAt))}
                </span>
              ),
            },
            { id: "status", header: "Status", cell: (e) => <AdminStatusBadge status={e.status} /> },
            {
              id: "actions",
              header: "Actions",
              hideable: false,
              cell: (e) => <EventDeleteButton id={e.id} version={e.version} slug={e.slug} />,
            },
          ]}
        />
      )}
      <AdminDetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.titleEn ?? "Event"}
        description={selected?.slug}
        footer={
          selected ? (
            <Link href={`/admin/events/${selected.id}`} className="text-sm font-medium text-[var(--admin-primary)] hover:underline">
              Edit event
            </Link>
          ) : null
        }
      >
        {selected ? (
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="text-[var(--admin-text-secondary)]">Starts</dt>
              <dd>{formatHotelDateTime(new Date(selected.startAt))}</dd>
            </div>
            <div>
              <dt className="text-[var(--admin-text-secondary)]">Ends</dt>
              <dd>{formatHotelDateTime(new Date(selected.endAt))}</dd>
            </div>
            <EventStatusBlock status={selected.status} />
          </dl>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}

function EventStatusBlock({ status }: { status: string }) {
  return (
    <div>
      <dt className="text-[var(--admin-text-secondary)]">Status</dt>
      <dd>
        <AdminStatusBadge status={status} />
      </dd>
    </div>
  );
}

function CalendarMonth({ events, onSelect }: { events: CalendarEvent[]; onSelect: (e: CalendarEvent) => void }) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const days: Date[] = [];
  for (let d = new Date(monthStart); d <= monthEnd; d.setDate(d.getDate() + 1)) {
    days.push(new Date(d));
  }
  return (
    <div className="rounded-xl ring-1 ring-[var(--admin-border)]">
      <p className="border-b border-[var(--admin-border)] px-4 py-3 text-sm font-medium">
        {monthStart.toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "Asia/Colombo" })}
      </p>
      <ul className="divide-y divide-[var(--admin-border)]">
        {days.map((day) => {
          const dayEvents = events.filter((e) => {
            const start = new Date(e.startAt);
            return start.getFullYear() === day.getFullYear() && start.getMonth() === day.getMonth() && start.getDate() === day.getDate();
          });
          return (
            <li key={day.toISOString()} className="flex gap-4 px-4 py-3 text-sm">
              <span className="w-16 shrink-0 font-medium text-[var(--admin-text-secondary)]">{day.getDate()}</span>
              <div className="flex flex-wrap gap-2">
                {dayEvents.length === 0 ? (
                  <span className="text-[var(--admin-text-secondary)]">—</span>
                ) : (
                  dayEvents.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => onSelect(e)}
                      className="rounded-lg bg-[var(--admin-surface-muted)] px-2 py-1 text-left hover:ring-1 hover:ring-[var(--admin-primary)]"
                    >
                      {e.titleEn}
                    </button>
                  ))
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}