import { AdminPage } from "@/components/admin/admin-page";
import { getAdminSessionUser } from "@/lib/auth/session";
import { loadDashboardSnapshot } from "@/server/queries/admin-dashboard";
import { DashboardOverview } from "@/components/admin-v2/dashboard/dashboard-overview";

export default async function AdminOverviewPage() {
  const user = await getAdminSessionUser();
  const snapshot = user ? await loadDashboardSnapshot(user.role).catch(() => ({})) : {};

  return (
    <AdminPage
      title="Dashboard"
      lede="Operational overview for content, guest reviews, restaurant activity, and enquiries. Figures reflect live database records for your role."
    >
      {user ? <DashboardOverview snapshot={snapshot} role={user.role} /> : null}
    </AdminPage>
  );
}