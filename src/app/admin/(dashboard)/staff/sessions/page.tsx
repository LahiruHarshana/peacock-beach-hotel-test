import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { StaffSessionsWorkspace } from "@/components/admin-v2/modules/staff/staff-sessions-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";

export default async function StaffSessionsPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:sessions:read")) redirect("/admin");
  return (
    <AdminPage title="Active sessions" lede="Revocable session records created at staff sign-in.">
      <StaffWorkspaceNav />
      <StaffSessionsWorkspace canRevoke={roleHasPermission(user.role, "staff:sessions:revoke")} currentSessionId={user.staffSessionId} />
    </AdminPage>
  );
}