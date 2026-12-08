import { AdminPage } from "@/components/admin/admin-page";
import { RestaurantOverviewWorkspace } from "@/components/admin-v2/modules/dining/restaurant-overview-workspace";

export default function RestaurantOverviewPage() {
  return (
    <AdminPage
      title="Restaurant operations"
      lede="Live service metrics derived from reservations, seating sessions, waitlist, and kitchen orders."
    >
      <RestaurantOverviewWorkspace />
    </AdminPage>
  );
}