import { AdminPage } from "@/components/admin/admin-page";
import { StaffAccessRequestsWorkspace } from "@/components/admin-v2/modules/staff/staff-access-requests-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { redirect } from "next/navigation";

export default async function AccountAccessRequestsPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:access-requests:submit")) redirect("/admin");
  return (
    <AdminPage title="My access requests" lede="Request a supported predefined role change for OWNER review.">
      <StaffAccessRequestsWorkspace mode="self" />
    </AdminPage>
  );
}