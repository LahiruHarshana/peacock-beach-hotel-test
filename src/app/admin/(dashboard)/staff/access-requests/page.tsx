import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { StaffAccessRequestsWorkspace } from "@/components/admin-v2/modules/staff/staff-access-requests-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";

export default async function StaffAccessRequestsPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:access-requests:review")) redirect("/admin");
  return (
    <AdminPage title="Access requests" lede="OWNER review queue. Approvals use secure role assignment.">
      <StaffWorkspaceNav />
      <StaffAccessRequestsWorkspace mode="review" />
    </AdminPage>
  );
}