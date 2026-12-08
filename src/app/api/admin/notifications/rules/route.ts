import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listNotificationRules } from "@/server/services/notifications/rules";
import { listNotificationEventDefinitions } from "@/lib/notifications/event-registry";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("notifications:rules:read", req);
    const rules = await listNotificationRules();
    const registry = listNotificationEventDefinitions().map((d) => ({
      eventType: d.eventType,
      label: d.label,
      sourceModule: d.sourceModule,
      category: d.category,
      mandatory: Boolean(d.mandatory),
    }));
    return jsonSuccess({ rules, registry }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}