import { AdminPage } from "@/components/admin/admin-page";
import { WalkInsWorkspace } from "@/components/admin-v2/modules/dining/walk-ins-workspace";

export default function DiningWalkInsPage() {
  return (
    <AdminPage title="Walk-ins" lede="Register guests arriving without a reservation and open a seating session.">
      <WalkInsWorkspace />
    </AdminPage>
  );
}