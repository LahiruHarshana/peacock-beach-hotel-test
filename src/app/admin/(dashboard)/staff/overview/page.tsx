import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { getStaffOverviewMetrics } from "@/server/services/staff-admin";

export default async function StaffOverviewPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:read")) redirect("/admin");
  const metrics = await getStaffOverviewMetrics();
  const { totals } = metrics;
  return (
    <AdminPage title="Staff overview" lede="Database-derived staff and security metrics.">
      <StaffWorkspaceNav />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total accounts" value={totals.total} />
        <MetricCard label="Active" value={totals.active} />
        <MetricCard label="Inactive" value={totals.inactive} />
        <MetricCard label="Locked" value={totals.locked} />
        <MetricCard label="Must change password" value={totals.mustChange} />
        <MetricCard label="Active sessions" value={totals.activeSessions} />
        <MetricCard label="Logins (7 days)" value={metrics.recentLogins} />
        <MetricCard label="Failed logins (7 days)" value={metrics.recentFailures} />
      </div>
    </AdminPage>
  );
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <AdminCard>
      <AdminCardBody className="py-4">
        <p className="text-xs text-[var(--admin-text-secondary)]">{label}</p>
        <p className="text-2xl font-semibold">{value}</p>
      </AdminCardBody>
    </AdminCard>
  );
}