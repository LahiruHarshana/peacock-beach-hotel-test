import { AdminPage } from "@/components/admin/admin-page";
import { SeoWorkspaceNav } from "@/components/admin-v2/modules/seo/seo-workspace-nav";
import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { loadSeoOverview } from "@/server/services/seo-admin";

export default async function SeoOverviewPage() {
  try {
    await requireAdminPermission("seo:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="SEO management">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view SEO tools.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const overview = await loadSeoOverview();

  return (
    <AdminPage title="SEO management" lede="Read-only configuration validation. Public metadata is not modified automatically from this workspace.">
      <SeoWorkspaceNav />
      <ul className="space-y-3 text-sm">
        {overview.checks.map((check) => (
          <li key={check.id} className="rounded-lg border border-[var(--admin-border)] p-4">
            <div className="flex items-center justify-between gap-2">
              <strong>{check.label}</strong>
              <span className="text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">{check.status}</span>
            </div>
            <p className="mt-2 text-[var(--admin-text-secondary)]">{check.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-[var(--admin-text-secondary)]">Sitemap: {overview.sitemapUrl}</p>
    </AdminPage>
  );
}