import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsDateRangeControl } from "@/components/admin-v2/modules/analytics/analytics-date-range-control";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AnalyticsOverviewWorkspace } from "@/components/admin-v2/modules/analytics/analytics-overview-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { loadExecutiveOverview } from "@/server/services/analytics/overview";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AnalyticsExecutivePage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("analytics:executive");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Executive analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view executive analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "executive")) {
    return (
      <AdminPage title="Executive analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Executive analytics access denied.</p>
      </AdminPage>
    );
  }

  const sp = await searchParams;
  const from = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const to = Array.isArray(sp.to) ? sp.to[0] : sp.to;
  const compare = (Array.isArray(sp.compare) ? sp.compare[0] : sp.compare) === "1";
  const range = normalizeAnalyticsRange({ preset: (sp.preset as string) ?? "last_30_days", from, to, compare });
  const overview = await loadExecutiveOverview(user.role, range);

  return (
    <AdminPage
      title="Executive analytics"
      lede="Management KPIs from live operational data. Order values are recorded totals, not verified paid revenue."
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
        <AnalyticsOverviewWorkspace overview={overview} />
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}