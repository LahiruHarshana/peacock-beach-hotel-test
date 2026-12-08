import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { StaffDepartmentsWorkspace } from "@/components/admin-v2/modules/staff/staff-departments-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";

export default async function StaffDepartmentsPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:read")) redirect("/admin");
  return (
    <AdminPage title="Departments" lede="Organizational groupings. Departments do not grant permissions.">
      <StaffWorkspaceNav />
      <StaffDepartmentsWorkspace canManage={roleHasPermission(user.role, "staff:departments:manage")} />
    </AdminPage>
  );
}