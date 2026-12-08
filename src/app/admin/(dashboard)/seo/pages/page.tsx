import { AdminPage } from "@/components/admin/admin-page";
import { SeoWorkspaceNav } from "@/components/admin-v2/modules/seo/seo-workspace-nav";
import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { loadSeoPageInventory } from "@/server/services/seo-admin";
import { SeoMetadataDraftLinks } from "@/components/admin-v2/modules/seo/seo-metadata-draft-links";
import { roleHasPermission } from "@/lib/auth/roles";
import { getAdminSessionUser } from "@/lib/auth/session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function SeoPagesPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("seo:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="SEO page inventory">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view SEO inventory.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const sp = await searchParams;
  const locale = (Array.isArray(sp.locale) ? sp.locale[0] : sp.locale) ?? "";
  const user = await getAdminSessionUser();
  const canEditMetadata = user ? roleHasPermission(user.role, "seo:metadata:write") || roleHasPermission(user.role, "content:write") : false;
  const rows = await loadSeoPageInventory();
  const filtered = locale ? rows.filter((row) => row.locale === locale) : rows;

  return (
    <AdminPage title="SEO page inventory" lede="Routes derived from public site structure and published database entities.">
      <SeoWorkspaceNav />
      <div className="mb-4 text-sm text-[var(--admin-text-secondary)]">
        Showing {filtered.length} routes{locale ? ` (${locale})` : ""}.
      </div>
      {canEditMetadata ? (
        <div className="mb-6">
          <h2 className="mb-3 text-sm font-semibold">Supported metadata draft entry points</h2>
          <SeoMetadataDraftLinks />
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-[var(--admin-border)]">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-left">
            <tr>
              <th className="px-3 py-2">Path</th>
              <th className="px-3 py-2">Locale</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Authority</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((row) => (
              <tr key={`${row.locale}:${row.path}`} className="border-t border-[var(--admin-border)]">
                <td className="px-3 py-2 font-mono text-xs">{row.path}</td>
                <td className="px-3 py-2">{row.locale}</td>
                <td className="px-3 py-2">{row.entityType}</td>
                <td className="px-3 py-2">{row.renderingAuthority}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}