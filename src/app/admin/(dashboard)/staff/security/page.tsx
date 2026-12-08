import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { StaffWorkspaceNav } from "@/components/admin-v2/modules/staff/staff-workspace-nav";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { listStaffSecurityEvents } from "@/server/repositories/staff-security-events";

export default async function StaffSecurityPage() {
  const user = await getAdminSessionUser();
  if (!user || !roleHasPermission(user.role, "staff:security:read")) redirect("/admin");
  const events = await listStaffSecurityEvents({ page: 1, pageSize: 50 });
  return (
    <AdminPage title="Security activity" lede="Recorded staff authentication and administration events.">
      <StaffWorkspaceNav />
      <div className="overflow-x-auto rounded-lg border border-[var(--admin-border)]">
        <table className="min-w-full text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-left">
            <tr>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Event</th>
              <th className="px-3 py-2">Outcome</th>
              <th className="px-3 py-2">Target</th>
            </tr>
          </thead>
          <tbody>
            {events.items.map((row) => (
              <tr key={row.id} className="border-t border-[var(--admin-border)]">
                <td className="px-3 py-2 whitespace-nowrap">{new Date(row.at).toLocaleString()}</td>
                <td className="px-3 py-2 font-mono text-xs">{row.eventType}</td>
                <td className="px-3 py-2">{row.outcome}</td>
                <td className="px-3 py-2 font-mono text-xs">{row.targetUserId ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {events.items.length === 0 ? (
          <p className="p-4 text-sm text-[var(--admin-text-secondary)]">No security events recorded yet.</p>
        ) : null}
      </div>
    </AdminPage>
  );
}