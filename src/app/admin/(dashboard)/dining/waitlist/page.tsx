import { AdminPage } from "@/components/admin/admin-page";
import { WaitlistWorkspace } from "@/components/admin-v2/modules/dining/waitlist-workspace";

export default function DiningWaitlistPage() {
  return (
    <AdminPage title="Waiting list" lede="Track parties waiting for tables. Estimated times are staff-entered only.">
      <WaitlistWorkspace />
    </AdminPage>
  );
}