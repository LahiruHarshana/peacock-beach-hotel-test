import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { loadSecurityAnalytics } from "@/server/services/analytics/security";
import { AnalyticsDateRangeControl } from "@/components/admin-v2/modules/analytics/analytics-date-range-control";
import { SecurityAnalyticsCharts } from "@/components/admin-v2/modules/analytics/security-analytics-charts";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AnalyticsSecurityPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("analytics:security");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Security analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view security analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "security")) {
    return (
      <AdminPage title="Security analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Security analytics access denied.</p>
      </AdminPage>
    );
  }

  const sp = await searchParams;
  const from = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const to = Array.isArray(sp.to) ? sp.to[0] : sp.to;
  const compare = (Array.isArray(sp.compare) ? sp.compare[0] : sp.compare) === "1";
  const range = normalizeAnalyticsRange({ preset: (sp.preset as string) ?? "last_30_days", from, to, compare });
  const snapshot = await loadSecurityAnalytics(range.from, range.to);

  return (
    <AdminPage title="Security analytics" lede="Aggregated staff security events — no authentication secrets are displayed.">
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
        <SecurityAnalyticsCharts eventsByType={snapshot.eventsByType} />
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <Stat label="Successful logins" value={snapshot.successfulLogins} />
          <Stat label="Failed logins" value={snapshot.failedLogins} />
          <Stat label="Active accounts" value={snapshot.activeAccounts} />
          <Stat label="Active sessions" value={snapshot.activeSessions} />
        </dl>
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-[var(--admin-border)] p-4">
      <dt className="text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold">{value}</dd>
    </div>
  );
}