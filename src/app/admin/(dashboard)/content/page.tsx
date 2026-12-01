import { redirect } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { ContentStudioWorkspace } from "@/components/admin-v2/modules/content/content-studio-workspace";
import { CONTENT_STUDIO_SECTIONS } from "@/lib/content/cms-sections";
import { roleHasPermission } from "@/lib/auth/roles";
import { getAdminSessionUser } from "@/lib/auth/session";
import { buildContentStudioSnapshot } from "@/server/services/website-content-snapshot";

export default async function AdminContentStudioPage() {
  const user = await getAdminSessionUser();
  if (!user) redirect("/admin/login");
  const sections = CONTENT_STUDIO_SECTIONS.filter((section) => roleHasPermission(user.role, section.readPermission));
  if (sections.length === 0) redirect("/admin");
  const initialSection = sections[0]!.id;
  const initialEntities = await buildContentStudioSnapshot(initialSection);

  return (
    <AdminPage
      title="Website Content Studio"
      lede="Inspect original website media, static code-managed slots, and database-backed imagery. Drafts snapshot live content without altering the public site until approved publish on supported entities."
    >
      <ContentStudioWorkspace
        sections={sections.map((s) => ({ id: s.id, label: s.label }))}
        initialSection={initialSection}
        initialEntities={initialEntities}
        canWrite={roleHasPermission(user.role, "content:write")}
        canApprove={roleHasPermission(user.role, "content:approve")}
        canPublish={roleHasPermission(user.role, "content:publish")}
      />
    </AdminPage>
  );
}