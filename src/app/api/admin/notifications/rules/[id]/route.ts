import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { notificationRulePatchSchema } from "@/lib/validation/notifications";
import { patchNotificationRule } from "@/server/services/notifications/rules";
import { ROLES, type UserRole } from "@/lib/auth/roles";
import type { DeliveryChannel } from "@/lib/notifications/types";
import { verifyStepUpCredentials } from "@/lib/staff/step-up";
import { writeAuditLog } from "@/server/audit/write-audit-log";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:rules:manage", req);
    const { id: eventType } = await params;
    const decoded = decodeURIComponent(eventType);
    const body = notificationRulePatchSchema.parse(await req.json());
    if (body.enabled === false || (body.recipientRoles && body.recipientRoles.length > 0)) {
      if (!body.confirmPassword) {
        throw new DomainError("FORBIDDEN", "Recent authentication required for this rule change.", 403);
      }
      await verifyStepUpCredentials({
        userId: user.id,
        email: user.email,
        confirmPassword: body.confirmPassword,
        confirmOtp: body.confirmOtp,
        scope: "notifications.rules.manage",
      });
    }
    const recipientRoles = body.recipientRoles?.filter((r): r is UserRole => ROLES.includes(r as UserRole));
    const updated = await patchNotificationRule({
      eventType: decoded,
      version: body.version,
      actorId: user.id,
      enabled: body.enabled,
      priority: body.priority,
      recipientRoles,
      deliveryChannels: body.deliveryChannels as DeliveryChannel[] | undefined,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "notifications.rule.update",
      targetType: "notification_rule",
      targetId: decoded,
      requestId,
      summary: JSON.stringify({
        enabled: updated.enabled,
        priority: updated.priority,
        recipientRoles: updated.recipientRoles,
      }).slice(0, 500),
    });
    return jsonSuccess(updated, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}