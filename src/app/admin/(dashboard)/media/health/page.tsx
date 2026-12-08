import { AdminPage } from "@/components/admin/admin-page";
import { runMediaHealthPreflight } from "@/server/services/media-dam";
import { MediaHealthRefresh } from "@/components/admin-v2/modules/media/media-health-refresh";

export default async function MediaHealthPage() {
  const report = await runMediaHealthPreflight();
  return (
    <AdminPage title="Media health" lede="Read-only diagnostics. Does not modify public paths or Cloudinary assets.">
      <dl className="grid gap-3 sm:grid-cols-2 text-sm">
        <HealthField label="Checked at" value={report.checkedAt} />
        <HealthField label="Registry slots" value={String(report.registrySlots)} />
        <HealthField label="Missing registrations" value={String(report.missingRegistrations)} />
        <HealthField label="Protected flag gaps" value={String(report.protectedWithoutFlag)} />
      </dl>
      <p className="mt-3 text-xs text-[var(--admin-text-secondary)]">{report.notes.join(" ")}</p>
      <MediaHealthRefresh />
    </AdminPage>
  );
}

function HealthField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[var(--admin-border)] p-3">
      <dt className="text-xs text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}