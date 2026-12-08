import { AdminPage } from "@/components/admin/admin-page";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export default async function MediaOverviewPage() {
  const metrics = await getMediaOverviewMetrics();
  const { totals } = metrics;
  return (
    <AdminPage title="Media overview" lede="Database-derived DAM metrics. Cloudinary account totals are not estimated here.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Registered assets" value={totals.assets} />
        <MetricCard label="Images" value={totals.images} />
        <MetricCard label="Protected originals" value={totals.protectedOriginals} />
        <MetricCard label="Archived" value={totals.archived} />
        <MetricCard label="Content slot mappings" value={totals.contentSlotMappings} />
        <MetricCard label="DB slot mappings" value={totals.databaseSlotMappings} />
        <MetricCard label="Duplicate checksum groups" value={totals.duplicateChecksumGroups} />
        <MetricCard label="Registered bytes" value={formatBytes(totals.registeredBytes)} />
      </div>
      <p className="mt-4 text-sm text-[var(--admin-text-secondary)]">{metrics.notes.join(" ")}</p>
    </AdminPage>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <AdminCard>
      <AdminCardBody className="py-4">
        <p className="text-xs text-[var(--admin-text-secondary)]">{label}</p>
        <p className="text-2xl font-semibold">{value}</p>
      </AdminCardBody>
    </AdminCard>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}