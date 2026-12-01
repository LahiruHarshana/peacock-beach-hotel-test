import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, adminPrimaryLinkClass } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { EventsListWorkspace } from "@/components/admin-v2/modules/events/events-list-workspace";
import { listEventsForAdminQuery, listEventsInRange } from "@/server/repositories/events";
import { ADMIN_HOTEL_TIMEZONE } from "@/lib/admin/timezone";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function monthRangeInColombo(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const from = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const to = new Date(Date.UTC(year, month, 0, 23, 59, 59));
  return { from, to };
}

export default async function AdminEventsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 20;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "ALL";
  const when = (Array.isArray(sp.when) ? sp.when[0] : sp.when) ?? "all";
  const statusFilter = status === "DRAFT" || status === "PUBLISHED" ? status : "ALL";

  const { items, total, pageSize: limit } = await listEventsForAdminQuery({
    page,
    pageSize,
    q,
    status: statusFilter,
    when: when === "upcoming" || when === "past" ? when : "all",
  });

  const { from, to } = monthRangeInColombo();
  const calendarRaw = await listEventsInRange({ from, to, status: statusFilter });

  const tableRows = items.map((event) => ({
    id: String(event._id),
    slug: event.slug,
    titleEn: event.title.en,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    status: event.status,
    version: event.version,
  }));

  const calendarEvents = calendarRaw.map((event) => ({
    id: String(event._id),
    slug: event.slug,
    titleEn: event.title.en,
    startAt: event.startAt.toISOString(),
    endAt: event.endAt.toISOString(),
    status: event.status,
  }));

  return (
    <AdminPage
      title="Events"
      lede="Upcoming and past offers appear on the public events page only after they are published."
      action={
        <Link href="/admin/events/new" className={adminPrimaryLinkClass()}>
          New event
        </Link>
      }
    >
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search slug or title…"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [
                { value: "ALL", label: "All statuses" },
                { value: "PUBLISHED", label: "Published" },
                { value: "DRAFT", label: "Draft" },
              ],
            },
            {
              name: "when",
              label: "Schedule",
              value: when,
              options: [
                { value: "all", label: "All dates" },
                { value: "upcoming", label: "Upcoming" },
                { value: "past", label: "Past" },
              ],
            },
          ]}
        />
      </Suspense>
      <EventsListWorkspace tableRows={tableRows} calendarEvents={calendarEvents} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}