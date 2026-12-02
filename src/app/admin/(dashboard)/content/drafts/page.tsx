import { AdminPage } from "@/components/admin/admin-page";
import { ContentDraftsWorkspace } from "@/components/admin-v2/modules/content/content-drafts-workspace";

export default function ContentDraftsPage() {
  return (
    <AdminPage title="Content drafts" lede="Drafts snapshot live media without changing the public website until publish.">
      <ContentDraftsWorkspace />
    </AdminPage>
  );
}