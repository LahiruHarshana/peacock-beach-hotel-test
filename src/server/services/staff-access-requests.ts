import "server-only";
import { ObjectId } from "mongodb";
import { ROLES, type UserRole } from "@/lib/auth/roles";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { StaffAccessRequestDoc, StaffAccessRequestStatus } from "@/lib/staff/mfa-types";
import { assignStaffRole } from "@/server/services/staff-admin";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";
import { verifyStepUpCredentials } from "@/lib/staff/step-up";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

export async function createAccessRequest(input: {
  requesterId: string;
  requesterRole: UserRole;
  requestedRole: UserRole;
  reason: string;
}) {
  if (!ROLES.includes(input.requestedRole)) throw new DomainError("VALIDATION_ERROR", "Invalid role.", 422);
  if (input.requestedRole === "OWNER") {
    throw new DomainError("FORBIDDEN", "OWNER access cannot be requested through self-service.", 403);
  }
  if (input.requestedRole === input.requesterRole) {
    throw new DomainError("CONFLICT", "You already have this role.", 409);
  }
  const db = await getDb();
  const pending = await db.collection(COLLECTIONS.staffAccessRequests).findOne({
    requesterId: input.requesterId,
    status: "PENDING",
  });
  if (pending) throw new DomainError("CONFLICT", "You already have a pending access request.", 409);

  const now = new Date();
  const doc: StaffAccessRequestDoc = {
    _id: new ObjectId(),
    requesterId: input.requesterId,
    requestedRole: input.requestedRole,
    currentRole: input.requesterRole,
    reason: input.reason.trim().slice(0, 2000),
    status: "PENDING",
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.staffAccessRequests).insertOne(doc);
  await recordStaffSecurityEvent({
    eventType: "access_request.created",
    actorId: input.requesterId,
    outcome: "success",
    newState: input.requestedRole,
  });
  await emitNotificationEvent({
    eventType: "staff.access_request.created",
    entityType: "staff_access_request",
    entityId: String(doc._id),
    actorId: input.requesterId,
    payload: { requestedRole: input.requestedRole },
  });
  scheduleNotificationProcessing();
  return sanitize(doc);
}

export async function cancelAccessRequest(input: { id: string; requesterId: string; version: number }) {
  const db = await getDb();
  const updated = await db.collection<StaffAccessRequestDoc>(COLLECTIONS.staffAccessRequests).findOneAndUpdate(
    { _id: new ObjectId(input.id), requesterId: input.requesterId, status: "PENDING", version: input.version },
    { $set: { status: "CANCELLED", updatedAt: new Date() }, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Request not found or already reviewed.", 409);
  return sanitize(updated);
}

export async function reviewAccessRequest(input: {
  id: string;
  status: Extract<StaffAccessRequestStatus, "APPROVED" | "REJECTED">;
  decisionReason: string;
  version: number;
  reviewerId: string;
  reviewerRole: UserRole;
  reviewerEmail: string;
  confirmPassword: string;
  confirmOtp?: string;
}) {
  if (input.reviewerRole !== "OWNER") throw new DomainError("FORBIDDEN", "Only OWNER may review access requests.", 403);
  await verifyStepUpCredentials({
    userId: input.reviewerId,
    email: input.reviewerEmail,
    confirmPassword: input.confirmPassword,
    confirmOtp: input.confirmOtp,
    scope: "access_request.review",
  });

  const db = await getDb();
  const req = await db.collection<StaffAccessRequestDoc>(COLLECTIONS.staffAccessRequests).findOne({
    _id: new ObjectId(input.id),
    status: "PENDING",
  });
  if (!req) throw new DomainError("NOT_FOUND", "Pending request not found.", 404);
  if (req.requesterId === input.reviewerId) {
    throw new DomainError("FORBIDDEN", "You cannot approve your own request.", 403);
  }

  const now = new Date();
  const updated = await db.collection<StaffAccessRequestDoc>(COLLECTIONS.staffAccessRequests).findOneAndUpdate(
    { _id: req._id, version: input.version, status: "PENDING" },
    {
      $set: {
        status: input.status,
        reviewerId: input.reviewerId,
        decisionReason: input.decisionReason.trim().slice(0, 2000),
        reviewedAt: now,
        updatedAt: now,
      },
      $inc: { version: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Request was updated by someone else.", 409);

  await recordStaffSecurityEvent({
    eventType: `access_request.${input.status.toLowerCase()}`,
    actorId: input.reviewerId,
    targetUserId: req.requesterId,
    outcome: "success",
    newState: input.status,
  });

  if (input.status === "APPROVED") {
    const requester = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(req.requesterId) });
    if (!requester) throw new DomainError("NOT_FOUND", "Requester not found.", 404);
    await assignStaffRole({
      id: req.requesterId,
      role: req.requestedRole as UserRole,
      version: (requester.version as number) ?? 1,
      actorId: input.reviewerId,
      actorRole: input.reviewerRole,
    });
  }

  await emitNotificationEvent({
    eventType: "staff.access_request.decided",
    entityType: "staff_access_request",
    entityId: String(req._id),
    actorId: input.reviewerId,
    payload: { decision: input.status, requesterId: req.requesterId, requestedRole: req.requestedRole },
  });
  scheduleNotificationProcessing();

  return sanitize(updated);
}

export async function listAccessRequests(input: {
  page: number;
  pageSize: number;
  requesterId?: string;
  status?: StaffAccessRequestStatus;
}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (input.requesterId) filter.requesterId = input.requesterId;
  if (input.status) filter.status = input.status;
  const skip = (input.page - 1) * input.pageSize;
  const [rows, total] = await Promise.all([
    db
      .collection<StaffAccessRequestDoc>(COLLECTIONS.staffAccessRequests)
      .find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(input.pageSize)
      .toArray(),
    db.collection(COLLECTIONS.staffAccessRequests).countDocuments(filter),
  ]);
  return { items: rows.map(sanitize), total, page: input.page, pageSize: input.pageSize };
}

function sanitize(doc: StaffAccessRequestDoc) {
  return {
    id: String(doc._id),
    requesterId: doc.requesterId,
    requestedRole: doc.requestedRole,
    currentRole: doc.currentRole,
    reason: doc.reason,
    status: doc.status,
    reviewerId: doc.reviewerId ?? null,
    decisionReason: doc.decisionReason ?? null,
    version: doc.version,
    createdAt: doc.createdAt.toISOString(),
    reviewedAt: doc.reviewedAt?.toISOString() ?? null,
  };
}