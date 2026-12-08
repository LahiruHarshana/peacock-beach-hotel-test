import "server-only";
import { ObjectId } from "mongodb";
import { ROLES, type UserRole } from "@/lib/auth/roles";
import { DomainError } from "@/lib/errors/api";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { listNotificationEventDefinitions } from "@/lib/notifications/event-registry";
import type { DeliveryChannel, NotificationPriority, NotificationRuleDoc } from "@/lib/notifications/types";
import { getEffectiveNotificationRule } from "@/server/services/notifications/effective-rule";

export { getEffectiveNotificationRule };

function defaultRolesForEvent(eventType: string): UserRole[] {
  const def = listNotificationEventDefinitions().find((d) => d.eventType === eventType);
  if (!def) return [];
  if (def.recipientPolicy.kind === "owner_only") return ["OWNER"];
  if (def.recipientPolicy.kind === "roles") return def.recipientPolicy.roles;
  return [...ROLES];
}

export async function listNotificationRules(): Promise<
  Array<NotificationRuleDoc & { label: string; mandatory?: boolean }>
> {
  const db = await getDb();
  const defs = listNotificationEventDefinitions();
  const stored = await db.collection<NotificationRuleDoc>(COLLECTIONS.notificationRules).find({}).toArray();
  const byType = new Map(stored.map((r) => [r.eventType, r]));
  return defs.map((def) => {
    const row = byType.get(def.eventType);
    if (row) return { ...row, label: def.label, mandatory: def.mandatory };
    return {
      _id: new ObjectId(),
      eventType: def.eventType,
      enabled: true,
      priority: def.defaultPriority,
      recipientRoles: defaultRolesForEvent(def.eventType),
      deliveryChannels: def.supportedChannels,
      version: 1,
      updatedAt: new Date(0),
      label: def.label,
      mandatory: def.mandatory,
    };
  });
}

export async function patchNotificationRule(input: {
  eventType: string;
  version: number;
  actorId: string;
  enabled?: boolean;
  priority?: NotificationPriority;
  recipientRoles?: UserRole[];
  deliveryChannels?: DeliveryChannel[];
}) {
  const def = listNotificationEventDefinitions().find((d) => d.eventType === input.eventType);
  if (!def) throw new DomainError("NOT_FOUND", "Unknown event type.", 404);
  if (def.mandatory && input.enabled === false) {
    throw new DomainError("FORBIDDEN", "Mandatory notification rules cannot be disabled.", 403);
  }
  const db = await getDb();
  const now = new Date();
  const existing = await db.collection<NotificationRuleDoc>(COLLECTIONS.notificationRules).findOne({
    eventType: input.eventType,
  });
  if (!existing) {
    const created: NotificationRuleDoc = {
      _id: new ObjectId(),
      eventType: input.eventType,
      enabled: input.enabled ?? true,
      priority: input.priority ?? def.defaultPriority,
      recipientRoles: input.recipientRoles ?? defaultRolesForEvent(input.eventType),
      deliveryChannels: input.deliveryChannels ?? def.supportedChannels,
      version: 1,
      updatedAt: now,
      updatedBy: input.actorId,
    };
    await db.collection(COLLECTIONS.notificationRules).insertOne(created);
    return created;
  }
  if (existing.version !== input.version) throw new DomainError("CONFLICT", "Rule version mismatch.", 409);
  const updated = await db.collection<NotificationRuleDoc>(COLLECTIONS.notificationRules).findOneAndUpdate(
    { eventType: input.eventType, version: input.version },
    {
      $set: {
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(input.priority ? { priority: input.priority } : {}),
        ...(input.recipientRoles ? { recipientRoles: input.recipientRoles } : {}),
        ...(input.deliveryChannels ? { deliveryChannels: input.deliveryChannels } : {}),
        updatedAt: now,
        updatedBy: input.actorId,
      },
      $inc: { version: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Rule version mismatch.", 409);
  return updated;
}