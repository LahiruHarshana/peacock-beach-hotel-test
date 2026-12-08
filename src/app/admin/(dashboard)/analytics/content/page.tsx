import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { loadContentAnalytics } from "@/server/services/analytics/content";

export default async function AnalyticsContentPage() {
  try {
    await requireAdminPermission("analytics:content");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Content analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view content analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "content")) {
    return (
      <AdminPage title="Content analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Content analytics access denied.</p>
      </AdminPage>
    );
  }

  const snapshot = await loadContentAnalytics();

  return (
    <AdminPage title="Content analytics" lede="Publishing inventory and CMS draft workflow counts (not visitor popularity).">
      <AnalyticsLayoutChrome role={user.role}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Stat label="Published rooms" value={snapshot.published.rooms} />
          <Stat label="Unpublished / draft rooms" value={snapshot.drafts.rooms} />
          <Stat label="Published events" value={snapshot.published.events} />
          <Stat label="Draft events" value={snapshot.drafts.events} />
          <Stat label="Published menu items" value={snapshot.published.menuItems} />
          <Stat label="Missing EN/RU fields (rooms + events)" value={snapshot.missingTranslationFields} />
        </dl>
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-[var(--admin-border)] p-4">
      <dt className="text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold">{value}</dd>
    </div>
  );
}