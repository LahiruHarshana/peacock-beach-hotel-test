import "server-only";
import { ROLES, type UserRole } from "@/lib/auth/roles";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { getNotificationEventDefinition } from "@/lib/notifications/event-registry";
import type {
  DeliveryChannel,
  NotificationEventDefinition,
  NotificationPriority,
  NotificationRuleDoc,
} from "@/lib/notifications/types";

export type EffectiveNotificationRule = {
  eventType: string;
  enabled: boolean;
  priority: NotificationPriority;
  recipientRoles: UserRole[];
  deliveryChannels: DeliveryChannel[];
  persisted: boolean;
};

function defaultRolesForDef(def: NotificationEventDefinition): UserRole[] {
  if (def.recipientPolicy.kind === "owner_only") return ["OWNER"];
  if (def.recipientPolicy.kind === "roles") return def.recipientPolicy.roles;
  return [...ROLES];
}

export async function getEffectiveNotificationRule(eventType: string): Promise<EffectiveNotificationRule | null> {
  const def = getNotificationEventDefinition(eventType);
  if (!def) return null;
  const db = await getDb();
  const stored = await db.collection<NotificationRuleDoc>(COLLECTIONS.notificationRules).findOne({ eventType });
  if (stored) {
    return {
      eventType,
      enabled: stored.enabled,
      priority: stored.priority,
      recipientRoles: stored.recipientRoles.filter((r): r is UserRole => ROLES.includes(r as UserRole)),
      deliveryChannels: stored.deliveryChannels,
      persisted: true,
    };
  }
  return {
    eventType,
    enabled: true,
    priority: def.defaultPriority,
    recipientRoles: defaultRolesForDef(def),
    deliveryChannels: def.supportedChannels,
    persisted: false,
  };
}