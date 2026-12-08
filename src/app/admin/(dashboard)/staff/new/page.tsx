import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffCreateWorkspace } from "@/components/admin-v2/modules/staff/staff-create-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";

export default async function StaffCreatePage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:create")) redirect("/admin");
  return (
    <AdminPage title="Create staff" lede="Owner-controlled credential setup. Deliver the one-time token through your approved channel.">
      <StaffCreateWorkspace />
    </AdminPage>
  );
}