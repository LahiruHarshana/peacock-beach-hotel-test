import Link from "next/link";
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  ChefHat,
  ClipboardList,
  Inbox,
  MessageSquareQuote,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import type { DashboardSnapshot } from "@/server/queries/admin-dashboard";
import { roleHasPermission, type UserRole } from "@/lib/auth/roles";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { AdminStatCard } from "@/components/admin-v2/ui/admin-stat-card";
import { AdminCard, AdminCardBody, AdminCardHeader } from "@/components/admin-v2/ui/admin-card";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminEmptyState } from "@/components/admin-v2/feedback/admin-empty-state";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function DashboardOverview({ snapshot, role }: { snapshot: DashboardSnapshot; role: UserRole }) {
  const needsAttention: string[] = [];
  if (snapshot.reviews?.pending) needsAttention.push(`${snapshot.reviews.pending} guest review(s) awaiting moderation`);
  if (snapshot.rooms?.drafts) needsAttention.push(`${snapshot.rooms.drafts} room record(s) still in draft`);
  if (snapshot.events?.drafts) needsAttention.push(`${snapshot.events.drafts} event(s) still in draft`);
  if (snapshot.translation?.incompleteRecords)
    needsAttention.push(`${snapshot.translation.incompleteRecords} content record(s) with missing EN/RU fields`);
  if (snapshot.dining?.activeOrders)
    needsAttention.push(`${snapshot.dining.activeOrders} restaurant order(s) in progress`);
  if (snapshot.enquiryCrm?.overdueFollowUps)
    needsAttention.push(`${snapshot.enquiryCrm.overdueFollowUps} overdue enquiry follow-up(s)`);
  if (snapshot.enquiryCrm?.unassigned)
    needsAttention.push(`${snapshot.enquiryCrm.unassigned} unassigned active enquiry(ies)`);

  const quickActions = [
    { href: "/admin/rooms/new", label: "Add room", permission: "rooms:write" as const },
    { href: "/admin/events/new", label: "Create event", permission: "events:write" as const },
    { href: "/admin/media", label: "Upload media", permission: "media:write" as const },
    { href: "/admin/reviews", label: "Moderate reviews", permission: "reviews:read" as const },
    { href: "/admin/dining/menu", label: "Manage menu", permission: "dining:read" as const },
    { href: "/admin/dining/reservations", label: "Reservations", permission: "dining:read" as const },
    { href: "/admin/dining/orders", label: "Orders", permission: "dining:read" as const },
    { href: "/admin/settings", label: "Website settings", permission: "users:manage" as const },
    { href: "/admin/enquiries", label: "Room enquiries", permission: "enquiries:read" as const },
    { href: "/admin/enquiries/follow-ups", label: "Enquiry follow-ups", permission: "enquiries:follow-ups" as const },
  ].filter((action) => roleHasPermission(role, action.permission));

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-[var(--admin-text-secondary)]">Key metrics</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {snapshot.rooms ? (
            <>
              <AdminStatCard label="Room records" value={snapshot.rooms.total} href="/admin/rooms" icon={BedDouble} />
              <AdminStatCard
                label="Published rooms"
                value={snapshot.rooms.published}
                hint={`${snapshot.rooms.drafts} draft(s)`}
                href="/admin/rooms"
                icon={BedDouble}
              />
            </>
          ) : null}
          {snapshot.events ? (
            <>
              <AdminStatCard label="Events" value={snapshot.events.total} href="/admin/events" icon={CalendarDays} />
              <AdminStatCard
                label="Upcoming published"
                value={snapshot.events.upcomingPublished}
                hint={`${snapshot.events.drafts} draft(s)`}
                href="/admin/events"
                icon={CalendarDays}
              />
            </>
          ) : null}
          {snapshot.reviews ? (
            <AdminStatCard
              label="Pending reviews"
              value={snapshot.reviews.pending}
              href="/admin/reviews"
              icon={MessageSquareQuote}
            />
          ) : null}
          {snapshot.dining ? (
            <>
              <AdminStatCard
                label="Reservations today"
                value={snapshot.dining.reservationsToday}
                href="/admin/dining/reservations"
                icon={ClipboardList}
              />
              <AdminStatCard
                label="Active orders"
                value={snapshot.dining.activeOrders}
                href="/admin/dining/orders"
                icon={ShoppingBag}
              />
            </>
          ) : null}
          {snapshot.enquiryCrm ? (
            <>
              <AdminStatCard label="New enquiries" value={snapshot.enquiryCrm.newCount} href="/admin/enquiries" icon={Inbox} />
              <AdminStatCard label="Active enquiries" value={snapshot.enquiryCrm.active} href="/admin/enquiries" icon={Inbox} />
              <AdminStatCard
                label="Follow-ups due"
                value={snapshot.enquiryCrm.dueFollowUps}
                href="/admin/enquiries/follow-ups"
                icon={Inbox}
              />
              <AdminStatCard
                label="Unassigned"
                value={snapshot.enquiryCrm.unassigned}
                href="/admin/enquiries?assigned=UNASSIGNED"
                icon={Inbox}
              />
            </>
          ) : null}
          {snapshot.enquiries ? (
            <AdminStatCard label="Room enquiries (total)" value={snapshot.enquiries.recentCount} icon={AlertCircle} />
          ) : null}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <AdminCard className="xl:col-span-1">
          <AdminCardHeader>
            <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Needs attention</h3>
          </AdminCardHeader>
          <AdminCardBody>
            {needsAttention.length === 0 ? (
              <AdminEmptyState icon={AlertCircle} title="No urgent items" description="Operations look clear for your permissions." />
            ) : (
              <ul className="space-y-2 text-sm text-[var(--admin-text-primary)]">
                {needsAttention.map((item) => (
                  <li key={item} className="flex gap-2 rounded-lg bg-[var(--admin-surface-muted)] px-3 py-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--admin-warning)]" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </AdminCardBody>
        </AdminCard>

        <AdminCard className="xl:col-span-2">
          <AdminCardHeader className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Quick actions</h3>
          </AdminCardHeader>
          <AdminCardBody className="flex flex-wrap gap-2">
            {quickActions.map((action) => (
              <Link key={action.href} href={action.href}>
                <AdminButton type="button" variant="secondary">
                  {action.label}
                </AdminButton>
              </Link>
            ))}
          </AdminCardBody>
        </AdminCard>
      </div>

      {snapshot.dining ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <AdminCard>
            <AdminCardHeader>
              <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Restaurant — order status</h3>
            </AdminCardHeader>
            <AdminCardBody>
              {Object.keys(snapshot.dining.ordersByStatus).length === 0 ? (
                <AdminEmptyState icon={ChefHat} title="No orders recorded" />
              ) : (
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(snapshot.dining.ordersByStatus).map(([status, count]) => (
                    <div key={status} className="rounded-lg bg-[var(--admin-surface-muted)] p-3">
                      <dt className="text-xs text-[var(--admin-text-secondary)]">{status}</dt>
                      <dd className="text-lg font-semibold">{count}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </AdminCardBody>
          </AdminCard>

          <AdminCard>
            <AdminCardHeader className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Upcoming reservations</h3>
              <Link href="/admin/dining/reservations" className="text-sm text-[var(--admin-primary)] hover:underline">
                View all
              </Link>
            </AdminCardHeader>
            <AdminCardBody>
              {snapshot.dining.upcomingReservations.length === 0 ? (
                <AdminEmptyState icon={UtensilsCrossed} title="No upcoming reservations" />
              ) : (
                <ul className="divide-y divide-[var(--admin-border)]">
                  {snapshot.dining.upcomingReservations.map((row) => (
                    <li key={row.code} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                      <div>
                        <p className="font-medium">{row.guestName}</p>
                        <p className="text-[var(--admin-text-secondary)]">
                          {row.time} · {row.tableName} · {row.guests} guests
                        </p>
                      </div>
                      <AdminStatusBadge status={row.status} />
                    </li>
                  ))}
                </ul>
              )}
            </AdminCardBody>
          </AdminCard>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {snapshot.enquiryCrm ? (
          <AdminCard>
            <AdminCardHeader className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Recent room enquiries</h3>
              <Link href="/admin/enquiries" className="text-sm text-[var(--admin-primary)] hover:underline">
                Open inbox
              </Link>
            </AdminCardHeader>
            <AdminCardBody>
              {snapshot.enquiryCrm.latest.length === 0 ? (
                <AdminEmptyState icon={Inbox} title="No enquiries stored yet" />
              ) : (
                <ul className="divide-y divide-[var(--admin-border)] text-sm">
                  {snapshot.enquiryCrm.latest.map((row) => (
                    <li key={row.code} className="flex items-center justify-between gap-2 py-3">
                      <div>
                        {row.id ? (
                          <Link href={`/admin/enquiries/${row.id}`} className="font-medium text-[var(--admin-primary)] hover:underline">
                            {row.code}
                          </Link>
                        ) : (
                          <p className="font-medium">{row.code}</p>
                        )}
                        <p className="text-[var(--admin-text-secondary)]">
                          {row.channel} · {formatHotelDateTime(new Date(row.createdAt))}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </AdminCardBody>
          </AdminCard>
        ) : snapshot.enquiries ? (
          <AdminCard>
            <AdminCardHeader>
              <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Recent room enquiries</h3>
            </AdminCardHeader>
            <AdminCardBody>
              <AdminEmptyState icon={BedDouble} title="Enquiry CRM requires enquiries:read" />
            </AdminCardBody>
          </AdminCard>
        ) : null}

        {snapshot.audit ? (
          <AdminCard>
            <AdminCardHeader className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Recent activity</h3>
              <Link href="/admin/audit" className="text-sm text-[var(--admin-primary)] hover:underline">
                Full audit log
              </Link>
            </AdminCardHeader>
            <AdminCardBody>
              {snapshot.audit.length === 0 ? (
                <AdminEmptyState icon={Settings} title="No audit entries yet" />
              ) : (
                <ul className="divide-y divide-[var(--admin-border)] text-sm">
                  {snapshot.audit.map((row) => (
                    <li key={row.id} className="py-3">
                      <p className="font-medium">{row.action}</p>
                      <p className="text-[var(--admin-text-secondary)]">
                        {row.targetType} · {formatHotelDateTime(new Date(row.at))}
                      </p>
                      <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">{row.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </AdminCardBody>
          </AdminCard>
        ) : null}
      </div>

      {(snapshot.rooms || snapshot.reviews) && (
        <AdminCard>
          <AdminCardHeader>
            <h3 className="text-sm font-semibold text-[var(--admin-text-primary)]">Content overview</h3>
          </AdminCardHeader>
          <AdminCardBody className="grid gap-4 sm:grid-cols-3">
            {snapshot.rooms ? (
              <div className="rounded-lg bg-[var(--admin-surface-muted)] p-4">
                <p className="text-xs text-[var(--admin-text-secondary)]">Rooms published</p>
                <p className="text-xl font-semibold">
                  {snapshot.rooms.published}/{snapshot.rooms.total}
                </p>
              </div>
            ) : null}
            {snapshot.events ? (
              <div className="rounded-lg bg-[var(--admin-surface-muted)] p-4">
                <p className="text-xs text-[var(--admin-text-secondary)]">Events upcoming</p>
                <p className="text-xl font-semibold">{snapshot.events.upcomingPublished}</p>
              </div>
            ) : null}
            {snapshot.reviews ? (
              <div className="rounded-lg bg-[var(--admin-surface-muted)] p-4">
                <p className="text-xs text-[var(--admin-text-secondary)]">Reviews pending</p>
                <p className="text-xl font-semibold">{snapshot.reviews.pending}</p>
              </div>
            ) : null}
          </AdminCardBody>
        </AdminCard>
      )}
    </div>
  );
}