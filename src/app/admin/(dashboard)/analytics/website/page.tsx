import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { loadWebsiteAnalyticsStatus } from "@/server/services/seo-admin";

export default async function AnalyticsWebsitePage() {
  try {
    await requireAdminPermission("analytics:website");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Website analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view website analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "website")) {
    return (
      <AdminPage title="Website analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Website analytics access denied.</p>
      </AdminPage>
    );
  }

  const status = loadWebsiteAnalyticsStatus();

  return (
    <AdminPage
      title="Website analytics"
      lede="Read-only provider readiness. Admin does not install public tracking scripts automatically."
    >
      <AnalyticsLayoutChrome role={user.role}>
        {status.status === "NOT_CONFIGURED" ? (
          <div className="space-y-3 text-sm">
            <p>No supported website analytics provider is configured in environment variables.</p>
            <ul className="list-disc pl-5 text-[var(--admin-text-secondary)]">
              {status.checklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm">
            Provider: <strong>{status.provider}</strong> — {status.detail} (not verified live.)
          </p>
        )}
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}