import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { AdminPageHeader } from "@/components/admin-v2/layout/admin-page-header";
import { NotificationsPreferencesWorkspace } from "@/components/admin-v2/modules/notifications/notifications-preferences-workspace";
import { redirect } from "next/navigation";

export default async function NotificationPreferencesPage() {
  try {
    await requireAdminPermission("notifications:preferences:write-own");
  } catch (error) {
    if (error instanceof AuthError && error.code === "UNAUTHORIZED") redirect("/admin/login");
    throw error;
  }
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Notification preferences" description="Personal delivery preferences (in-app and optional external channels)." />
      <NotificationsPreferencesWorkspace />
    </div>
  );
}