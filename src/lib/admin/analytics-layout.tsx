import type { UserRole } from "@/lib/auth/roles";
import { analyticsNavHrefsForRole } from "@/lib/admin/analytics-navigation";
import { AnalyticsWorkspaceNav } from "@/components/admin-v2/modules/analytics/analytics-workspace-nav";

export function AnalyticsLayoutChrome({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const visibleHrefs = analyticsNavHrefsForRole(role);
  return (
    <>
      <AnalyticsWorkspaceNav visibleHrefs={visibleHrefs} />
      {children}
    </>
  );
}