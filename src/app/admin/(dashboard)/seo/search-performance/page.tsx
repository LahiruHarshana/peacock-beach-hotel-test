import { AdminPage } from "@/components/admin/admin-page";
import { SeoWorkspaceNav } from "@/components/admin-v2/modules/seo/seo-workspace-nav";
import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { loadSearchConsoleStatus } from "@/server/services/seo-admin";

export default async function SeoSearchPerformancePage() {
  try {
    await requireAdminPermission("seo:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Search performance">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view search performance.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const status = loadSearchConsoleStatus();

  return (
    <AdminPage title="Search performance" lede="Google Search Console integration readiness — no fabricated rankings or impressions.">
      <SeoWorkspaceNav />
      <p className="text-sm text-[var(--admin-text-secondary)]">
        Status: <strong>{status.status}</strong> — {status.detail}
      </p>
    </AdminPage>
  );
}