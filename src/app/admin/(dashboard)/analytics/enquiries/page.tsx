import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AnalyticsDateRangeControl } from "@/components/admin-v2/modules/analytics/analytics-date-range-control";
import { EnquiryAnalyticsCharts } from "@/components/admin-v2/modules/analytics/enquiry-analytics-charts";
import { EnquiryReportsWorkspace } from "@/components/admin-v2/modules/enquiries/enquiry-reports-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { roleHasPermission } from "@/lib/auth/roles";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AnalyticsEnquiriesPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("analytics:enquiries");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Enquiry analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view enquiry analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "enquiries")) {
    return (
      <AdminPage title="Enquiry analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Enquiry analytics access denied.</p>
      </AdminPage>
    );
  }

  const sp = await searchParams;
  const from = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const to = Array.isArray(sp.to) ? sp.to[0] : sp.to;
  const compare = (Array.isArray(sp.compare) ? sp.compare[0] : sp.compare) === "1";
  const range = normalizeAnalyticsRange({ preset: (sp.preset as string) ?? "last_30_days", from, to, compare });
  const snapshot = await loadEnquiryReports(range.from, range.to);
  const canExport = roleHasPermission(user.role, "reports:export");

  return (
    <AdminPage title="Enquiry analytics" lede="CRM metrics for enquiries created in the selected Colombo date range. SPAM is excluded.">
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
        <EnquiryAnalyticsCharts snapshot={snapshot} />
        <EnquiryReportsWorkspace snapshot={snapshot} canExport={canExport} />
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}