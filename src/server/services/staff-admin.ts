import "server-only";
import { ObjectId } from "mongodb";
import { randomBytes } from "node:crypto";
import { ROLES, roleHasPermission, type UserRole } from "@/lib/auth/roles";
import { hashPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db/transaction";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import { generatePasswordResetToken } from "@/lib/staff/password-reset-token";
import { assertOwnerMutationAllowed, assertRoleAssignmentAllowed } from "@/lib/staff/owner-protection";
import type { AccountStatus, StaffUserDoc } from "@/lib/staff/types";
import { countStaffInDepartment } from "@/server/repositories/staff-departments";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";
import { revokeAllStaffSessions } from "@/server/repositories/staff-sessions";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

const PROTECTED_USER_FIELDS = new Set([
  "passwordHash",
  "tokenVersion",
  "role",
  "status",
  "_id",
  "emailNormalized",
  "failedLoginCount",
  "lockedUntil",
]);

export function sanitizeStaffUser(doc: StaffUserDoc) {
  return {
    id: String(doc._id),
    email: doc.emailNormalized,
    name: doc.name ?? doc.emailNormalized,
    firstName: doc.firstName ?? null,
    lastName: doc.lastName ?? null,
    phone: doc.phone ?? null,
    employeeCode: doc.employeeCode ?? null,
    departmentId: doc.departmentId ?? null,
    jobTitle: doc.jobTitle ?? null,
    role: doc.role,
    status: doc.status,
    mustChangePassword: Boolean(doc.mustChangePassword),
    lastLoginAt: doc.lastLoginAt?.toISOString() ?? null,
    lockedUntil: doc.lockedUntil?.toISOString() ?? null,
    version: doc.version ?? 1,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

import { PERMISSIONS as ALL_PERMISSIONS } from "@/lib/auth/roles";

export function effectivePermissions(role: UserRole): string[] {
  return ALL_PERMISSIONS.filter((p) => roleHasPermission(role, p as (typeof ALL_PERMISSIONS)[number]));
}

export async function getStaffOverviewMetrics() {
  const db = await getDb();
  const users = db.collection<StaffUserDoc>(COLLECTIONS.users);
  const now = new Date();
  const [total, active, inactive, locked, mustChange] = await Promise.all([
    users.countDocuments({}),
    users.countDocuments({ status: "ACTIVE" }),
    users.countDocuments({ status: "INACTIVE" }),
    users.countDocuments({ lockedUntil: { $gt: now } }),
    users.countDocuments({ mustChangePassword: true }),
  ]);
  const byRole = await users
    .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$role", count: { $sum: 1 } } }])
    .toArray();
  const byDepartment = await users
    .aggregate<{ _id: string | null; count: number }>([{ $group: { _id: "$departmentId", count: { $sum: 1 } } }])
    .toArray();
  const recentLogins = await db
    .collection(COLLECTIONS.staffSecurityEvents)
    .countDocuments({ eventType: "login.success", at: { $gte: new Date(now.getTime() - 7 * 86_400_000) } });
  const recentFailures = await db
    .collection(COLLECTIONS.staffSecurityEvents)
    .countDocuments({ eventType: "login.failure", at: { $gte: new Date(now.getTime() - 7 * 86_400_000) } });
  const activeSessions = await db.collection(COLLECTIONS.staffSessions).countDocuments({
    status: "ACTIVE",
    expiresAt: { $gt: now },
  });
  return {
    totals: { total, active, inactive, locked, mustChange, activeSessions },
    byRole: byRole.map((r) => ({ role: r._id, count: r.count })),
    byDepartment: byDepartment.map((d) => ({ departmentId: d._id, count: d.count })),
    recentLogins,
    recentFailures,
  };
}

export async function listStaff(input: {
  page: number;
  pageSize: number;
  q?: string;
  role?: UserRole;
  status?: AccountStatus;
  departmentId?: string;
}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (input.role) filter.role = input.role;
  if (input.status) filter.status = input.status;
  if (input.departmentId) filter.departmentId = input.departmentId;
  if (input.q?.trim()) {
    const q = input.q.trim();
    filter.$or = [
      { emailNormalized: { $regex: q, $options: "i" } },
      { name: { $regex: q, $options: "i" } },
      { employeeCode: { $regex: q, $options: "i" } },
    ];
  }
  const skip = (input.page - 1) * input.pageSize;
  const [rows, total] = await Promise.all([
    db
      .collection<StaffUserDoc>(COLLECTIONS.users)
      .find(filter, {
        projection: {
          passwordHash: 0,
        },
      })
      .sort({ name: 1, emailNormalized: 1 })
      .skip(skip)
      .limit(input.pageSize)
      .toArray(),
    db.collection(COLLECTIONS.users).countDocuments(filter),
  ]);
  return {
    items: rows.map(sanitizeStaffUser),
    total,
    page: input.page,
    pageSize: input.pageSize,
  };
}

export async function getStaffById(id: string) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  const doc = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne(
    { _id: new ObjectId(id) },
    { projection: { passwordHash: 0 } },
  );
  return doc ? { ...sanitizeStaffUser(doc), effectivePermissions: effectivePermissions(doc.role) } : null;
}

export async function createStaffAccount(input: {
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  employeeCode?: string;
  departmentId?: string;
  jobTitle?: string;
  actorId: string;
  actorRole: UserRole;
  requestId?: string;
}) {
  if (!ROLES.includes(input.role)) throw new DomainError("VALIDATION_ERROR", "Invalid role.", 422);
  assertRoleAssignmentAllowed(input.actorRole, input.role, "", input.actorId);
  if (input.role === "OWNER" && input.actorRole !== "OWNER") {
    throw new DomainError("FORBIDDEN", "Only an OWNER may create OWNER accounts.", 403);
  }
  const emailNormalized = input.email.trim().toLowerCase();
  const tempPassword = randomBytes(14).toString("base64url");
  const passwordHash = await hashPassword(tempPassword);
  const { raw: setupToken, hash: tokenHash } = generatePasswordResetToken();
  const tokenExpires = new Date(Date.now() + 72 * 60 * 60 * 1000);

  const created = await runInTransaction(async ({ session }) => {
    const db = await getDb();
    const existing = await db
      .collection(COLLECTIONS.users)
      .findOne({ emailNormalized }, { session });
    if (existing) throw new DomainError("CONFLICT", "An account with this email already exists.", 409);
    const now = new Date();
    const doc: StaffUserDoc = {
      _id: new ObjectId(),
      emailNormalized,
      name: input.name.trim(),
      phone: input.phone?.trim(),
      employeeCode: input.employeeCode?.trim(),
      departmentId: input.departmentId,
      jobTitle: input.jobTitle?.trim(),
      role: input.role,
      status: "ACTIVE",
      passwordHash,
      mustChangePassword: true,
      passwordChangedAt: now,
      tokenVersion: 0,
      failedLoginCount: 0,
      lockedUntil: null,
      createdBy: input.actorId,
      updatedBy: input.actorId,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    await db.collection(COLLECTIONS.users).insertOne(doc, { session });
    await db.collection(COLLECTIONS.staffPasswordResetTokens).insertOne(
      {
        _id: new ObjectId(),
        userId: String(doc._id),
        tokenHash,
        expiresAt: tokenExpires,
        createdBy: input.actorId,
        createdAt: now,
      },
      { session },
    );
    await recordStaffSecurityEvent(
      {
        eventType: "staff.created",
        actorId: input.actorId,
        targetUserId: String(doc._id),
        outcome: "success",
        newState: input.role,
        requestId: input.requestId,
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "staff.create",
          targetType: "user",
          targetId: String(doc._id),
          requestId: input.requestId,
          summary: emailNormalized,
        },
        { session },
      );
    }
    return doc;
  });

  return {
    staff: sanitizeStaffUser(created),
    /** One-time owner-controlled setup token (not stored in plaintext). */
    setupToken,
    expiresAt: tokenExpires.toISOString(),
  };
}

export async function updateStaffProfile(
  id: string,
  input: {
    name?: string;
    phone?: string;
    employeeCode?: string;
    departmentId?: string | null;
    jobTitle?: string;
    version: number;
    actorId: string;
    requestId?: string;
  },
) {
  if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
  const update: Record<string, unknown> = { updatedAt: new Date(), updatedBy: input.actorId };
  if (input.name !== undefined) update.name = input.name.trim();
  if (input.phone !== undefined) update.phone = input.phone.trim() || undefined;
  if (input.employeeCode !== undefined) update.employeeCode = input.employeeCode.trim() || undefined;
  if (input.departmentId !== undefined) update.departmentId = input.departmentId || undefined;
  if (input.jobTitle !== undefined) update.jobTitle = input.jobTitle.trim() || undefined;

  return runInTransaction(async ({ session }) => {
    const db = await getDb();
    const updated = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOneAndUpdate(
      { _id: new ObjectId(id), version: input.version },
      { $set: update, $inc: { version: 1 } },
      { returnDocument: "after", session, projection: { passwordHash: 0 } },
    );
    if (!updated) throw new DomainError("CONFLICT", "Staff record was updated by someone else.", 409);
    await recordStaffSecurityEvent(
      {
        eventType: "staff.profile.updated",
        actorId: input.actorId,
        targetUserId: id,
        outcome: "success",
        requestId: input.requestId,
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "staff.update",
          targetType: "user",
          targetId: id,
          requestId: input.requestId,
          summary: "profile",
        },
        { session },
      );
    }
    return sanitizeStaffUser(updated);
  });
}

export async function assignStaffRole(input: {
  id: string;
  role: UserRole;
  version: number;
  actorId: string;
  actorRole: UserRole;
  requestId?: string;
}) {
  if (!ObjectId.isValid(input.id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
  if (!ROLES.includes(input.role)) throw new DomainError("VALIDATION_ERROR", "Invalid role.", 422);

  return runInTransaction(async ({ session }) => {
    const db = await getDb();
    const current = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne(
      { _id: new ObjectId(input.id) },
      { session },
    );
    if (!current) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    assertRoleAssignmentAllowed(input.actorRole, input.role, input.id, input.actorId);
    await assertOwnerMutationAllowed(current, { role: input.role }, session);

    const updated = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOneAndUpdate(
      { _id: current._id, version: input.version },
      {
        $set: { role: input.role, updatedAt: new Date(), updatedBy: input.actorId },
        $inc: { version: 1, tokenVersion: 1 },
      },
      { returnDocument: "after", session, projection: { passwordHash: 0 } },
    );
    if (!updated) throw new DomainError("CONFLICT", "Staff record was updated by someone else.", 409);
    await revokeAllStaffSessions(input.id, input.actorId, undefined, session);
    await recordStaffSecurityEvent(
      {
        eventType: "staff.role.assigned",
        actorId: input.actorId,
        targetUserId: input.id,
        outcome: "success",
        previousState: current.role,
        newState: input.role,
        requestId: input.requestId,
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "staff.role.assign",
          targetType: "user",
          targetId: input.id,
          requestId: input.requestId,
          summary: `${current.role} → ${input.role}`,
        },
        { session },
      );
    }
    await emitNotificationEvent(
      {
        eventType: "security.role_changed",
        entityType: "staff_user",
        entityId: input.id,
        actorId: input.id,
        payload: { role: input.role },
      },
      { session },
    );
    scheduleNotificationProcessing();
    return { ...sanitizeStaffUser(updated), effectivePermissions: effectivePermissions(updated.role) };
  });
}

export async function setStaffAccountStatus(input: {
  id: string;
  status: AccountStatus;
  version: number;
  actorId: string;
  actorRole: UserRole;
  requestId?: string;
}) {
  if (!ObjectId.isValid(input.id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
  if (input.id === input.actorId && input.status === "INACTIVE") {
    throw new DomainError("FORBIDDEN", "You cannot deactivate your own account.", 403);
  }

  return runInTransaction(async ({ session }) => {
    const db = await getDb();
    const current = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne(
      { _id: new ObjectId(input.id) },
      { session },
    );
    if (!current) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    await assertOwnerMutationAllowed(current, { status: input.status }, session);

    const updated = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOneAndUpdate(
      { _id: current._id, version: input.version },
      {
        $set: { status: input.status, updatedAt: new Date(), updatedBy: input.actorId },
        $inc: { version: 1, tokenVersion: 1 },
      },
      { returnDocument: "after", session, projection: { passwordHash: 0 } },
    );
    if (!updated) throw new DomainError("CONFLICT", "Staff record was updated by someone else.", 409);
    await revokeAllStaffSessions(input.id, input.actorId, undefined, session);
    await recordStaffSecurityEvent(
      {
        eventType: input.status === "ACTIVE" ? "staff.activated" : "staff.deactivated",
        actorId: input.actorId,
        targetUserId: input.id,
        outcome: "success",
        previousState: current.status,
        newState: input.status,
        requestId: input.requestId,
      },
      session,
    );
    return sanitizeStaffUser(updated);
  });
}

export async function unlockStaffAccount(input: { id: string; version: number; actorId: string; requestId?: string }) {
  if (!ObjectId.isValid(input.id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
  return runInTransaction(async ({ session }) => {
    const db = await getDb();
    const updated = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOneAndUpdate(
      { _id: new ObjectId(input.id), version: input.version },
      {
        $set: { lockedUntil: null, failedLoginCount: 0, updatedAt: new Date(), updatedBy: input.actorId },
        $inc: { version: 1 },
      },
      { returnDocument: "after", session, projection: { passwordHash: 0 } },
    );
    if (!updated) throw new DomainError("CONFLICT", "Staff record was updated by someone else.", 409);
    await recordStaffSecurityEvent(
      {
        eventType: "staff.unlocked",
        actorId: input.actorId,
        targetUserId: input.id,
        outcome: "success",
        requestId: input.requestId,
      },
      session,
    );
    return sanitizeStaffUser(updated);
  });
}

export async function initiateStaffPasswordReset(input: {
  id: string;
  actorId: string;
  actorRole: UserRole;
  requestId?: string;
}) {
  if (!ObjectId.isValid(input.id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
  const { raw, hash } = generatePasswordResetToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await runInTransaction(async ({ session }) => {
    const db = await getDb();
    const user = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne(
      { _id: new ObjectId(input.id) },
      { session },
    );
    if (!user) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    if (user.role === "OWNER" && input.actorId !== user._id.toString() && input.actorRole !== "OWNER") {
      throw new DomainError("FORBIDDEN", "Unauthorized owner password reset.", 403);
    }
    await db.collection(COLLECTIONS.staffPasswordResetTokens).deleteMany({ userId: input.id, usedAt: { $exists: false } }, { session });
    await db.collection(COLLECTIONS.staffPasswordResetTokens).insertOne(
      {
        _id: new ObjectId(),
        userId: input.id,
        tokenHash: hash,
        expiresAt,
        createdBy: input.actorId,
        createdAt: new Date(),
      },
      { session },
    );
    await recordStaffSecurityEvent(
      {
        eventType: "staff.password.reset.initiated",
        actorId: input.actorId,
        targetUserId: input.id,
        outcome: "success",
        requestId: input.requestId,
      },
      session,
    );
  });

  return { resetToken: raw, expiresAt: expiresAt.toISOString() };
}

export async function completePasswordResetWithToken(input: { token: string; newPassword: string }) {
  if (input.newPassword.length < 10) {
    throw new DomainError("VALIDATION_ERROR", "Choose a stronger password (at least 10 characters).", 422);
  }
  const { hashPasswordResetToken, verifyPasswordResetToken } = await import("@/lib/staff/password-reset-token");
  const trimmed = input.token.trim();
  const tokenHash = hashPasswordResetToken(trimmed);
  const db = await getDb();
  const row = await db.collection(COLLECTIONS.staffPasswordResetTokens).findOne({
    tokenHash,
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });
  if (!row || !verifyPasswordResetToken(trimmed, row.tokenHash as string)) {
    throw new DomainError("NOT_FOUND", "Reset link is invalid or expired.", 404);
  }

  const passwordHash = await hashPassword(input.newPassword);
  await runInTransaction(async ({ session }) => {
    const used = await db.collection(COLLECTIONS.staffPasswordResetTokens).findOneAndUpdate(
      { _id: row._id, usedAt: { $exists: false } },
      { $set: { usedAt: new Date() } },
      { session, returnDocument: "after" },
    );
    if (!used) throw new DomainError("CONFLICT", "Reset token was already used.", 409);
    await db.collection(COLLECTIONS.users).updateOne(
      { _id: new ObjectId(row.userId as string) },
      {
        $set: {
          passwordHash,
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          updatedAt: new Date(),
        },
        $inc: { tokenVersion: 1, version: 1 },
      },
      { session },
    );
    await revokeAllStaffSessions(row.userId as string, row.userId as string, undefined, session);
    await recordStaffSecurityEvent(
      {
        eventType: "staff.password.reset.completed",
        targetUserId: row.userId as string,
        outcome: "success",
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "security.password_reset.completed",
        entityType: "staff_user",
        entityId: row.userId as string,
        actorId: row.userId as string,
        payload: {},
      },
      { session },
    );
  });
  scheduleNotificationProcessing();
}

export async function changeOwnPassword(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  sessionId?: string;
}) {
  if (input.newPassword.length < 10) {
    throw new DomainError("VALIDATION_ERROR", "Choose a stronger password (at least 10 characters).", 422);
  }
  const db = await getDb();
  const user = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("NOT_FOUND", "Account not found.", 404);
  const { verifyPassword } = await import("@/lib/auth/password");
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) throw new DomainError("FORBIDDEN", "Current password is incorrect.", 403);

  const passwordHash = await hashPassword(input.newPassword);
  await runInTransaction(async ({ session }) => {
    await db.collection(COLLECTIONS.users).updateOne(
      { _id: user._id },
      {
        $set: {
          passwordHash,
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          updatedAt: new Date(),
        },
        $inc: { tokenVersion: 1, version: 1 },
      },
      { session },
    );
    await revokeAllStaffSessions(input.userId, input.userId, input.sessionId, session);
    await recordStaffSecurityEvent(
      {
        eventType: "staff.password.changed",
        actorId: input.userId,
        targetUserId: input.userId,
        outcome: "success",
      },
      session,
    );
  });
}

export function stripProtectedFields(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!PROTECTED_USER_FIELDS.has(key)) out[key] = value;
  }
  return out;
}

export { countStaffInDepartment };