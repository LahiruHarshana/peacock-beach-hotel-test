import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AnalyticsDateRangeControl } from "@/components/admin-v2/modules/analytics/analytics-date-range-control";
import { RestaurantAnalyticsWorkspace } from "@/components/admin-v2/modules/analytics/restaurant-analytics-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { getRestaurantReports } from "@/server/services/dining-operations";
import { loadRestaurantOrderTrend } from "@/server/services/analytics/restaurant-series";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AnalyticsRestaurantPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("analytics:restaurant");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Restaurant analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view restaurant analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "restaurant")) {
    return (
      <AdminPage title="Restaurant analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Restaurant analytics access denied.</p>
      </AdminPage>
    );
  }

  const sp = await searchParams;
  const from = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const to = Array.isArray(sp.to) ? sp.to[0] : sp.to;
  const compare = (Array.isArray(sp.compare) ? sp.compare[0] : sp.compare) === "1";
  const range = normalizeAnalyticsRange({ preset: (sp.preset as string) ?? "last_30_days", from, to, compare });
  const [snapshot, ordersByDay] = await Promise.all([
    getRestaurantReports(range.from, range.to),
    loadRestaurantOrderTrend(range.from, range.to),
  ]);

  return (
    <AdminPage
      title="Restaurant analytics"
      lede="Reservations, walk-ins, and orders for the selected range. Gross order value uses historical order totals."
    >
      <AnalyticsLayoutChrome role={user.role}>
        <div className="mb-6">
          <AnalyticsDateRangeControl
            preset={range.preset}
            from={range.from}
            to={range.to}
            compare={compare}
            compareFrom={range.compareFrom}
            compareTo={range.compareTo}
          />
        </div>
        <RestaurantAnalyticsWorkspace snapshot={{ ...snapshot, ordersByDay }} />
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}