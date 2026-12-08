import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { AdminPageHeader } from "@/components/admin-v2/layout/admin-page-header";
import { NotificationsRulesWorkspace } from "@/components/admin-v2/modules/notifications/notifications-rules-workspace";
import { redirect } from "next/navigation";

export default async function NotificationRulesPage() {
  try {
    await requireAdminPermission("notifications:rules:read");
  } catch (error) {
    if (error instanceof AuthError && error.code === "UNAUTHORIZED") redirect("/admin/login");
    throw error;
  }
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Notification rules" description="Supported event registry and administrative rule overrides." />
      <NotificationsRulesWorkspace />
    </div>
  );
}