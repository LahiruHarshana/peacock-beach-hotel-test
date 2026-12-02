import { AdminPage } from "@/components/admin/admin-page";
import { ContentDraftEditorWorkspace } from "@/components/admin-v2/modules/content/content-draft-editor-workspace";
import { roleHasPermission } from "@/lib/auth/roles";
import { getAdminSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

type Params = { params: Promise<{ id: string }> };

export default async function ContentDraftEditorPage({ params }: Params) {
  const user = await getAdminSessionUser();
  if (!user) redirect("/admin/login");
  const { id } = await params;

  return (
    <AdminPage title="Draft editor" lede="Edit database content privately. Live public pages are unchanged until publish.">
      <ContentDraftEditorWorkspace
        draftId={id}
        canApprove={roleHasPermission(user.role, "content:approve")}
        canPublish={roleHasPermission(user.role, "content:publish")}
      />
    </AdminPage>
  );
}