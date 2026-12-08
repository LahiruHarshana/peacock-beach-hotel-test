import type { AdminPermission, UserRole } from "@/lib/auth/roles";
import type { ObjectId } from "mongodb";

export type NotificationSourceModule =
  | "crm"
  | "dining"
  | "content"
  | "media"
  | "staff"
  | "security";

export type NotificationCategory =
  | "enquiry"
  | "reservation"
  | "order"
  | "content"
  | "media"
  | "staff"
  | "security"
  | "reminder";

export type NotificationPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

export type NotificationEventProcessingStatus =
  | "PENDING"
  | "PROCESSING"
  | "PROCESSED"
  | "FAILED"
  | "DEAD";

export type DeliveryChannel = "IN_APP" | "EMAIL" | "SMS" | "WHATSAPP" | "TELEGRAM" | "PUSH";

export type DeliveryStatus =
  | "PENDING"
  | "PROCESSING"
  | "ACCEPTED_BY_PROVIDER"
  | "DELIVERED"
  | "FAILED"
  | "RETRY_SCHEDULED"
  | "SKIPPED"
  | "NOT_CONFIGURED"
  | "NOT_IMPLEMENTED";

export type NotificationEntityReference = {
  entityType: string;
  entityId: string;
  deepLinkPath?: string;
};

export type SafeNotificationPayload = Record<string, string | number | boolean | null | undefined>;

export type RecipientPolicy =
  | { kind: "permission_any"; permissions: AdminPermission[]; excludeActor?: boolean }
  | { kind: "roles"; roles: UserRole[]; excludeActor?: boolean }
  | { kind: "assignee"; permission: AdminPermission; payloadField?: string }
  | { kind: "payload_user"; field: string; permission: AdminPermission }
  | { kind: "actor_only" }
  | { kind: "owner_only" };

export type NotificationEventDefinition = {
  eventType: string;
  sourceModule: NotificationSourceModule;
  category: NotificationCategory;
  label: string;
  description: string;
  requiredRecipientPermissions: AdminPermission[];
  defaultPriority: NotificationPriority;
  recipientPolicy: RecipientPolicy;
  supportedChannels: DeliveryChannel[];
  preferenceEligible: boolean;
  mandatory?: boolean;
  deduplicationStrategy: "entity_event" | "entity_event_actor" | "custom_key";
  titleTemplate: (payload: SafeNotificationPayload) => string;
  messageTemplate: (payload: SafeNotificationPayload) => string;
};

export type NotificationEventDoc = {
  _id: ObjectId;
  eventId: string;
  eventType: string;
  sourceModule: NotificationSourceModule;
  entityType: string;
  entityId: string;
  actorId?: string | null;
  occurredAt: Date;
  eventVersion: number;
  deduplicationKey: string;
  safePayload: SafeNotificationPayload;
  processingStatus: NotificationEventProcessingStatus;
  attemptCount: number;
  nextAttemptAt: Date | null;
  processedAt: Date | null;
  lastError?: string | null;
  workerId?: string | null;
  claimedUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type NotificationInboxDoc = {
  _id: ObjectId;
  recipientId: string;
  eventId: string;
  eventType: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  message: string;
  entityReference: NotificationEntityReference;
  sourceModule: NotificationSourceModule;
  createdAt: Date;
  readAt: Date | null;
  archivedAt: Date | null;
};

export type NotificationPreferenceDoc = {
  _id: ObjectId;
  userId: string;
  version: number;
  categories: Partial<Record<NotificationCategory, { inApp: boolean; email: boolean }>>;
  events: Partial<Record<string, { inApp: boolean; email: boolean }>>;
  quietHours?: { start: string; end: string; timezone: string } | null;
  updatedAt: Date;
};

export type NotificationRuleDoc = {
  _id: ObjectId;
  eventType: string;
  enabled: boolean;
  priority: NotificationPriority;
  recipientRoles: UserRole[];
  deliveryChannels: DeliveryChannel[];
  version: number;
  updatedAt: Date;
  updatedBy?: string;
};

export type NotificationDeliveryAttemptDoc = {
  _id: ObjectId;
  eventId: string;
  notificationId?: string;
  recipientId: string;
  channel: DeliveryChannel;
  status: DeliveryStatus;
  attemptCount: number;
  createdAt: Date;
  lastAttemptAt: Date | null;
  nextRetryAt: Date | null;
  providerResponse?: string | null;
  failureReason?: string | null;
};