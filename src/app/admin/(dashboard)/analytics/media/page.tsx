import { AdminPage } from "@/components/admin/admin-page";
import { AnalyticsLayoutChrome } from "@/lib/admin/analytics-layout";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export default async function AnalyticsMediaPage() {
  try {
    await requireAdminPermission("analytics:media");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Media analytics">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view media analytics.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  if (!user || !roleHasAnalyticsModule(user.role, "media")) {
    return (
      <AdminPage title="Media analytics">
        <p className="text-sm text-[var(--admin-text-secondary)]">Media analytics access denied.</p>
      </AdminPage>
    );
  }

  const { totals, notes } = await getMediaOverviewMetrics();

  return (
    <AdminPage title="Media analytics" lede="DAM inventory metrics. Original website media is never modified from this workspace.">
      <AnalyticsLayoutChrome role={user.role}>
        <ul className="space-y-2 text-sm">
          <li>Total assets: {totals.assets}</li>
          <li>Protected originals: {totals.protectedOriginals}</li>
          <li>Archived: {totals.archived}</li>
          <li>Missing checksum: {totals.missingChecksum}</li>
          <li>Registered bytes (MongoDB): {totals.registeredBytes}</li>
          <li>Website slot mappings in DB: {totals.databaseSlotMappings} / expected {totals.contentSlotMappings}</li>
          <li>Duplicate checksum groups: {totals.duplicateChecksumGroups}</li>
        </ul>
        {notes.map((note) => (
          <p key={note} className="mt-3 text-xs text-[var(--admin-text-secondary)]">
            {note}
          </p>
        ))}
      </AnalyticsLayoutChrome>
    </AdminPage>
  );
}