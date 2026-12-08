import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffDirectoryWorkspace } from "@/components/admin-v2/modules/staff/staff-directory-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";

export default async function StaffDirectoryPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:read")) redirect("/admin");
  return (
    <AdminPage title="Staff directory" lede="Search, filter, and open staff accounts. Credentials are never displayed after creation.">
      <StaffDirectoryWorkspace canCreate={roleHasPermission(user.role, "staff:create")} />
    </AdminPage>
  );
}