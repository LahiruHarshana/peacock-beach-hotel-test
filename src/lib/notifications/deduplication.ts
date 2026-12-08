import type { NotificationEventDefinition, SafeNotificationPayload } from "@/lib/notifications/types";

export function buildDeduplicationKey(
  def: NotificationEventDefinition,
  entityId: string,
  actorId: string | null | undefined,
  customPart?: string,
): string {
  switch (def.deduplicationStrategy) {
    case "entity_event":
      return `${def.eventType}:${entityId}`;
    case "entity_event_actor":
      return `${def.eventType}:${entityId}:${actorId ?? "system"}`;
    case "custom_key":
      return `${def.eventType}:${customPart ?? entityId}`;
    default:
      return `${def.eventType}:${entityId}`;
  }
}

export function buildReminderDeduplicationKey(eventType: string, entityId: string, windowKey: string): string {
  return `reminder:${eventType}:${entityId}:${windowKey}`;
}

export function validateSafePayload(payload: SafeNotificationPayload): SafeNotificationPayload {
  const out: SafeNotificationPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined) continue;
    if (typeof value === "object") continue;
    const lower = key.toLowerCase();
    if (/(password|token|secret|otp|hash|jwt|recovery|email|phone|message)/i.test(lower)) continue;
    out[key] = value;
  }
  return out;
}