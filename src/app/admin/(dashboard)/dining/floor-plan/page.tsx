import { AdminPage } from "@/components/admin/admin-page";
import { DiningFloorPlanWorkspace } from "@/components/admin-v2/modules/dining/dining-floor-plan-workspace";

export default function DiningFloorPlanPage() {
  return (
    <AdminPage title="Floor plan" lede="Logical table grid with live seating sessions and upcoming reservation indicators.">
      <DiningFloorPlanWorkspace />
    </AdminPage>
  );
}