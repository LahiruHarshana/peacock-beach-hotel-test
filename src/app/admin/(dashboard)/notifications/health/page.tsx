import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { AdminPageHeader } from "@/components/admin-v2/layout/admin-page-header";
import { NotificationHealthPanel } from "@/components/admin-v2/modules/notifications/notifications-admin-panels";
import { redirect } from "next/navigation";

export default async function NotificationHealthPage() {
  try {
    await requireAdminPermission("notifications:system:read");
  } catch (error) {
    if (error instanceof AuthError && error.code === "UNAUTHORIZED") redirect("/admin/login");
    throw error;
  }
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Notification system health" description="Queue depth, processor heartbeat, and channel readiness." />
      <NotificationHealthPanel />
    </div>
  );
}