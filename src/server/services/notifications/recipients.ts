import "server-only";
import { ObjectId } from "mongodb";
import { roleHasPermission, type UserRole } from "@/lib/auth/roles";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import type { EffectiveNotificationRule } from "@/server/services/notifications/effective-rule";
import type { NotificationEventDefinition, NotificationPreferenceDoc, SafeNotificationPayload } from "@/lib/notifications/types";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";

type StaffCandidate = { id: string; role: UserRole; status: string };

async function listActiveStaff(): Promise<StaffCandidate[]> {
  const db = await getDb();
  const rows = await db
    .collection(COLLECTIONS.users)
    .find({ status: "ACTIVE" })
    .project({ role: 1, status: 1 })
    .toArray();
  return rows.map((r) => ({ id: String(r._id), role: r.role as UserRole, status: String(r.status) }));
}

async function resolveAssigneeId(
  entityType: string,
  entityId: string,
  payload: SafeNotificationPayload,
  payloadField?: string,
): Promise<string | null> {
  if (payloadField && payload[payloadField]) return String(payload[payloadField]);
  if (entityType === "room_enquiry") {
    const enquiry = await getRoomEnquiryById(entityId);
    const assigned = enquiry?.crm?.assignedStaffId;
    return assigned ? String(assigned) : null;
  }
  return null;
}

export function staffPassesMandatoryPreferences(
  def: NotificationEventDefinition,
  prefs: NotificationPreferenceDoc | null,
): boolean {
  if (def.mandatory) return true;
  if (!prefs) return true;
  const cat = prefs.categories?.[def.category];
  if (cat && cat.inApp === false) return false;
  const ev = prefs.events?.[def.eventType];
  if (ev && ev.inApp === false) return false;
  return true;
}

export async function resolveNotificationRecipients(input: {
  def: NotificationEventDefinition;
  entityType: string;
  entityId: string;
  actorId?: string | null;
  payload: SafeNotificationPayload;
  rule?: EffectiveNotificationRule | null;
}): Promise<string[]> {
  const staff = await listActiveStaff();
  const { def, actorId, payload } = input;
  let ids: string[] = [];

  const policy = def.recipientPolicy;
  switch (policy.kind) {
    case "permission_any": {
      ids = staff
        .filter((s) => policy.permissions.some((p) => roleHasPermission(s.role, p)))
        .map((s) => s.id);
      if (policy.excludeActor && actorId) ids = ids.filter((id) => id !== actorId);
      break;
    }
    case "roles": {
      ids = staff.filter((s) => policy.roles.includes(s.role)).map((s) => s.id);
      if (policy.excludeActor && actorId) ids = ids.filter((id) => id !== actorId);
      break;
    }
    case "assignee": {
      const assignee = await resolveAssigneeId(
        input.entityType,
        input.entityId,
        payload,
        policy.payloadField,
      );
      if (assignee) {
        const user = staff.find((s) => s.id === assignee);
        if (user && roleHasPermission(user.role, policy.permission)) ids = [assignee];
      }
      break;
    }
    case "payload_user": {
      const target = payload[policy.field];
      if (target) {
        const user = staff.find((s) => s.id === String(target));
        if (user && roleHasPermission(user.role, policy.permission)) ids = [String(target)];
      }
      break;
    }
    case "actor_only": {
      if (actorId) {
        const user = staff.find((s) => s.id === actorId);
        if (user && def.requiredRecipientPermissions.every((p) => roleHasPermission(user.role, p))) {
          ids = [actorId];
        }
      }
      break;
    }
    case "owner_only": {
      ids = staff.filter((s) => s.role === "OWNER").map((s) => s.id);
      break;
    }
    default:
      ids = [];
  }

  const roleById = new Map(staff.map((s) => [s.id, s.role]));
  let unique = [...new Set(ids)];

  const ruleRoles = input.rule?.recipientRoles;
  if (ruleRoles && ruleRoles.length > 0) {
    const allowedRoles = new Set<UserRole>(ruleRoles);
    unique = unique.filter((id) => {
      const role = roleById.get(id);
      return role ? allowedRoles.has(role) : false;
    });
  }

  const db = await getDb();
  const allowed: string[] = [];
  for (const userId of unique) {
    const role = roleById.get(userId);
    if (!role) continue;
    if (!def.requiredRecipientPermissions.every((p) => roleHasPermission(role, p))) continue;
    const mayAccess = await recipientMayViewEntity(userId, role, input.entityType, input.entityId);
    if (!mayAccess) continue;
    const prefs = await db.collection<NotificationPreferenceDoc>(COLLECTIONS.notificationPreferences).findOne({
      userId,
    });
    if (staffPassesMandatoryPreferences(def, prefs)) allowed.push(userId);
  }
  return allowed;
}

export async function recipientMayViewEntity(
  userId: string,
  role: UserRole,
  entityType: string,
  entityId: string,
): Promise<boolean> {
  const db = await getDb();
  if (entityType === "room_enquiry") {
    if (!roleHasPermission(role, "enquiries:read")) return false;
    const doc = await getRoomEnquiryById(entityId);
    return Boolean(doc);
  }
  if (entityType === "dining_reservation") {
    if (!roleHasPermission(role, "dining:reservations:read")) return false;
    if (!ObjectId.isValid(entityId)) return false;
    const doc = await db.collection(COLLECTIONS.tableReservations).findOne({ _id: new ObjectId(entityId) });
    return Boolean(doc);
  }
  if (entityType === "dining_order") {
    if (!roleHasPermission(role, "dining:orders:read") && !roleHasPermission(role, "dining:kitchen:read")) return false;
    if (!ObjectId.isValid(entityId)) return false;
    const doc = await db.collection(COLLECTIONS.diningOrders).findOne({ _id: new ObjectId(entityId) });
    return Boolean(doc);
  }
  if (entityType === "content_draft") {
    if (!roleHasPermission(role, "content:read")) return false;
    if (!ObjectId.isValid(entityId)) return false;
    const doc = await db.collection(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(entityId) });
    return Boolean(doc);
  }
  if (entityType === "staff_access_request") {
    if (role === "OWNER") return true;
    if (!ObjectId.isValid(entityId)) return false;
    const doc = await db.collection(COLLECTIONS.staffAccessRequests).findOne({
      _id: new ObjectId(entityId),
      requesterId: userId,
    });
    return Boolean(doc);
  }
  if (entityType === "staff_user") {
    return roleHasPermission(role, "staff:read") || userId === entityId;
  }
  if (entityType === "media_asset") {
    return roleHasPermission(role, "media:read");
  }
  if (entityType === "media_health") {
    return roleHasPermission(role, "media:health:read");
  }
  return false;
}