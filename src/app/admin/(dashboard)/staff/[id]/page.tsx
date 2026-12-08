import { redirect, notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffDetailWorkspace } from "@/components/admin-v2/modules/staff/staff-detail-workspace";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { getStaffById } from "@/server/services/staff-admin";

export default async function StaffDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:read")) redirect("/admin");
  const { id } = await params;
  const staff = await getStaffById(id);
  if (!staff) notFound();
  return (
    <AdminPage title="Staff profile" lede="Account lifecycle actions are audited and may revoke active sessions.">
      <StaffDetailWorkspace
        staff={{
          id: staff.id,
          email: staff.email,
          name: staff.name,
          role: staff.role,
          status: staff.status,
          version: staff.version,
          effectivePermissions: staff.effectivePermissions,
        }}
        permissions={{
          canUpdate: roleHasPermission(user.role, "staff:update"),
          canAssignRole: roleHasPermission(user.role, "staff:roles:assign"),
          canActivate: roleHasPermission(user.role, "staff:activate"),
          canDeactivate: roleHasPermission(user.role, "staff:deactivate"),
          canResetPassword: roleHasPermission(user.role, "staff:password-reset"),
          canRevokeSessions: roleHasPermission(user.role, "staff:sessions:revoke"),
        }}
      />
    </AdminPage>
  );
}