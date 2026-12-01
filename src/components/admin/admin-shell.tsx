import { filterNavGroups, filterNavItems } from "@/lib/admin/permissions";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AdminShellLayout } from "@/components/admin-v2/layout/admin-shell-layout";

export async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await getAdminSessionUser();
  if (!user) return <>{children}</>;

  const groups = filterNavGroups(user.role);
  const navItems = filterNavItems(user.role);

  return (
    <AdminShellLayout
      groups={groups}
      navItems={navItems}
      userEmail={user.email}
      userName={user.name}
      userRole={user.role}
    >
      {children}
    </AdminShellLayout>
  );
}