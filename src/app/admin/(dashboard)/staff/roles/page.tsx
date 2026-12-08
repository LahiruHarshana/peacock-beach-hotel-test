import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { buildRolePermissionMatrix } from "@/lib/staff/role-matrix";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export default async function StaffRolesPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:roles:read")) redirect("/admin");
  const db = await getDb();
  const counts = await db
    .collection(COLLECTIONS.users)
    .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$role", count: { $sum: 1 } } }])
    .toArray();
  const countMap = Object.fromEntries(counts.map((row) => [row._id, row.count]));
  const roles = buildRolePermissionMatrix();

  return (
    <AdminPage title="Roles & permissions" lede="Read-only matrix derived from server-side authorization definitions.">
      <StaffWorkspaceNav />
      <div className="space-y-6">
        {roles.map((role) => (
          <section key={role.role} className="rounded-lg border border-[var(--admin-border)] p-4">
            <header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{role.role}</h2>
              <span className="text-sm text-[var(--admin-text-secondary)]">
                {countMap[role.role] ?? 0} accounts
              </span>
            </header>
            <p className="mb-3 text-sm text-[var(--admin-text-secondary)]">{role.description}</p>
            <ul className="flex flex-wrap gap-2 text-xs">
              {role.permissions.map((perm) => (
                <li key={perm} className="rounded-md bg-[var(--admin-surface-muted)] px-2 py-1 font-mono">
                  {perm}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AdminPage>
  );
}