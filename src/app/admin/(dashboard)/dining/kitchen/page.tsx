import { AdminPage } from "@/components/admin/admin-page";
import { KitchenDisplayWorkspace } from "@/components/admin-v2/modules/dining/kitchen-display-workspace";

export default function KitchenDisplayPage() {
  return (
    <AdminPage title="Kitchen display" lede="Order queue for kitchen staff. Refreshes via bounded polling; no guest PII beyond order notes.">
      <KitchenDisplayWorkspace />
    </AdminPage>
  );
}