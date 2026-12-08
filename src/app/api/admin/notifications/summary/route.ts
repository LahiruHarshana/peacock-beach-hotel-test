import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { getNotificationSummary, sanitizeNotification } from "@/server/services/notifications/inbox";
import type { UserRole } from "@/lib/auth/roles";
import { recipientMayViewEntity } from "@/server/services/notifications/recipients";
import type { NotificationInboxDoc } from "@/lib/notifications/types";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const summary = await getNotificationSummary(user.id);
    const preview = await Promise.all(
      summary.preview.map(async (doc: NotificationInboxDoc) => {
        const mayView = await recipientMayViewEntity(
          user.id,
          user.role as UserRole,
          doc.entityReference.entityType,
          doc.entityReference.entityId,
        );
        return sanitizeNotification(doc, mayView);
      }),
    );
    return jsonSuccess({ unread: summary.unread, preview }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}