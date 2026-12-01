import { AdminPage } from "@/components/admin/admin-page";
import { EventEditorV2 } from "@/components/admin-v2/modules/events/event-editor-v2";

export default function AdminNewEventPage() {
  return (
    <AdminPage title="New event" lede="Drafts stay off the public events page until you publish them.">
      <EventEditorV2 mode="create" />
    </AdminPage>
  );
}
