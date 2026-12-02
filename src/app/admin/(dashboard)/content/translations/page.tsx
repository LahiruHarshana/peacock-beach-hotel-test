import { AdminPage } from "@/components/admin/admin-page";
import { ContentTranslationsWorkspace } from "@/components/admin-v2/modules/content/content-translations-workspace";

export default function ContentTranslationsPage() {
  return (
    <AdminPage title="Translation Center" lede="Bilingual completeness for rooms, events, and menu items stored in MongoDB.">
      <ContentTranslationsWorkspace />
    </AdminPage>
  );
}