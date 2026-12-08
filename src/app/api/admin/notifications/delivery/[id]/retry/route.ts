import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { retryDeliveryAttempt } from "@/server/services/notifications/delivery";
import { writeAuditLog } from "@/server/audit/write-audit-log";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:delivery:retry", req);
    const { id } = await params;
    const result = await retryDeliveryAttempt(id, user.id);
    await writeAuditLog({
      actorId: user.id,
      action: "notifications.delivery.retry",
      targetType: "notification_delivery",
      targetId: id,
      requestId,
      summary: result?.channel ?? "unknown",
    });
    return jsonSuccess({ attempt: result }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}