import { AdminPage } from "@/components/admin/admin-page";
import { RestaurantReportsWorkspace } from "@/components/admin-v2/modules/dining/restaurant-reports-workspace";

export default function DiningReportsPage() {
  return (
    <AdminPage
      title="Restaurant reports"
      lede="Aggregated metrics from reservations, walk-ins, and orders. Recorded order value is not verified paid revenue."
    >
      <RestaurantReportsWorkspace />
    </AdminPage>
  );
}