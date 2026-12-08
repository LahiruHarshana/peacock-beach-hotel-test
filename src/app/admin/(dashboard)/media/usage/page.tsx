import { AdminPage } from "@/components/admin/admin-page";
import { MediaUsageLookup } from "@/components/admin-v2/modules/media/media-usage-lookup";

export default function MediaUsagePage() {
  return (
    <AdminPage title="Usage inspection" lede="Scan known references before archive or deletion. Incomplete scans block destructive actions.">
      <MediaUsageLookup />
    </AdminPage>
  );
}