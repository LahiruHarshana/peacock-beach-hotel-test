import { AdminPage } from "@/components/admin/admin-page";
import { SeoWorkspaceNav } from "@/components/admin-v2/modules/seo/seo-workspace-nav";
import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { getAdminSessionUser } from "@/lib/auth/session";
import { runSeoTechnicalAudit } from "@/server/services/seo-admin";

export default async function SeoAuditPage() {
  try {
    await requireAdminPermission("seo:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="SEO technical audit">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view SEO audit.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  const canRun = user ? roleHasPermission(user.role, "seo:audit") : false;
  const audit = canRun ? await runSeoTechnicalAudit() : { findings: [], scannedAt: new Date().toISOString() };

  return (
    <AdminPage title="SEO technical audit" lede="Bounded read-only diagnostics on known first-party routes. No automatic public repairs.">
      <SeoWorkspaceNav />
      {!canRun ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">seo:audit permission required to load findings.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {audit.findings.map((finding) => (
            <li key={`${finding.code}-${finding.path ?? ""}`} className="rounded-md border border-[var(--admin-border)] p-3">
              <div className="flex justify-between gap-2">
                <strong>{finding.code}</strong>
                <span className="text-xs uppercase">{finding.severity}</span>
              </div>
              <p className="mt-1 text-[var(--admin-text-secondary)]">{finding.message}</p>
              {finding.path ? <p className="mt-1 font-mono text-xs">{finding.path}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </AdminPage>
  );
}