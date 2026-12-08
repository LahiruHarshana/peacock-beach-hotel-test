import { AdminPage } from "@/components/admin/admin-page";
import { ReportCenterWorkspace } from "@/components/admin-v2/modules/analytics/report-center-workspace";
import { ReportCenterPreview } from "@/components/admin-v2/modules/analytics/report-center-preview";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { REPORT_CATALOG } from "@/server/services/analytics/reports-catalog";

export default async function ReportCenterPage() {
  try {
    await requireAdminPermission("analytics:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Report center">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view reports.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user) {
    return (
      <AdminPage title="Report center">
        <p className="text-sm text-[var(--admin-text-secondary)]">Authentication required.</p>
      </AdminPage>
    );
  }

  const reports = REPORT_CATALOG.filter(
    (entry) => roleHasPermission(user.role, entry.permission) && roleHasAnalyticsModule(user.role, permissionToModule(entry.permission)),
  );
  const canExport = roleHasPermission(user.role, "reports:export");
  const range = normalizeAnalyticsRange({ preset: "last_30_days" });

  return (
    <AdminPage title="Report center" lede="Unified catalog with bounded CSV exports and module links. Metrics match underlying report services.">
      <ReportCenterWorkspace reports={reports} canExport={canExport} />
      <ReportCenterPreview reports={reports} canExport={canExport} defaultFrom={range.from} defaultTo={range.to} />
    </AdminPage>
  );
}

function permissionToModule(permission: string) {
  switch (permission) {
    case "analytics:executive":
      return "executive" as const;
    case "analytics:enquiries":
      return "enquiries" as const;
    case "analytics:restaurant":
      return "restaurant" as const;
    case "analytics:content":
      return "content" as const;
    case "analytics:media":
      return "media" as const;
    case "analytics:security":
      return "security" as const;
    default:
      return "executive" as const;
  }
}