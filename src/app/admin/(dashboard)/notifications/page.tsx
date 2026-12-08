import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { AdminPageHeader } from "@/components/admin-v2/layout/admin-page-header";
import { NotificationsInboxWorkspace } from "@/components/admin-v2/modules/notifications/notifications-inbox-workspace";
import { redirect } from "next/navigation";

export default async function NotificationsPage() {
  try {
    await requireAdminPermission("notifications:read-own");
  } catch (error) {
    if (error instanceof AuthError && error.code === "UNAUTHORIZED") redirect("/admin/login");
    throw error;
  }
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Notifications" description="In-app alerts across CRM, restaurant, content, media, and security." />
      <NotificationsInboxWorkspace />
    </div>
  );
}