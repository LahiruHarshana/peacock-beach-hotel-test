import Link from "next/link";
import { AdminPage } from "@/components/admin/admin-page";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export default async function MediaReportsPage() {
  const { totals } = await getMediaOverviewMetrics();
  return (
    <AdminPage title="Media reports" lede="Application-registered statistics only.">
      <ul className="space-y-2 text-sm">
        <li>Total assets: {totals.assets}</li>
        <li>Images: {totals.images}</li>
        <li>Videos: {totals.videos}</li>
        <li>Protected originals: {totals.protectedOriginals}</li>
        <li>Archived: {totals.archived}</li>
        <li>Missing checksum metadata: {totals.missingChecksum}</li>
      </ul>
      <p className="mt-4 text-sm">
        <Link className="underline" href="/api/admin/media/reports?format=csv">
          Download CSV export
        </Link>{" "}
        (requires media:reports permission)
      </p>
    </AdminPage>
  );
}