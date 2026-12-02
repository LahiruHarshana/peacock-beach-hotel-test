import { AdminPage } from "@/components/admin/admin-page";
import { ContentPublishingWorkspace } from "@/components/admin-v2/modules/content/content-publishing-workspace";
import { roleHasPermission } from "@/lib/auth/roles";
import { getAdminSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ContentPublishingPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getAdminSessionUser();
  if (!user) redirect("/admin/login");
  const sp = await searchParams;
  const draft = typeof sp.draft === "string" ? sp.draft : undefined;

  return (
    <AdminPage title="Publishing Center" lede="Review, approve, and publish authorized content drafts.">
      <ContentPublishingWorkspace
        initialDraftId={draft}
        canApprove={roleHasPermission(user.role, "content:approve")}
        canPublish={roleHasPermission(user.role, "content:publish")}
      />
    </AdminPage>
  );
}