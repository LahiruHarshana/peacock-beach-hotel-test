import { AdminPage } from "@/components/admin/admin-page";
import { ContentRevisionsWorkspace } from "@/components/admin-v2/modules/content/content-revisions-workspace";

export default function ContentRevisionsPage() {
  return (
    <AdminPage title="Revision history" lede="Immutable snapshots from publish actions. Restore creates a new private draft.">
      <ContentRevisionsWorkspace />
    </AdminPage>
  );
}