import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { TOTP, Secret } from "otpauth";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import { decryptMfaSecret, encryptMfaSecret, hashRecoveryCode } from "@/lib/staff/mfa-crypto";
import type { StaffMfaCredentialDoc } from "@/lib/staff/mfa-types";
import { verifyPassword } from "@/lib/auth/password";
import { runInTransaction } from "@/lib/db/transaction";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";

const ISSUER = "Peacock Beach Hotel";
const MAX_OTP_ATTEMPTS = 8;

function buildTotp(secretBase32: string, email: string) {
  return new TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
}

export async function getMfaCredentials(userId: string): Promise<StaffMfaCredentialDoc | null> {
  const db = await getDb();
  return db.collection<StaffMfaCredentialDoc>(COLLECTIONS.staffMfaCredentials).findOne({ userId });
}

export async function beginMfaEnrollment(input: { userId: string; email: string; currentPassword: string }) {
  const db = await getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("NOT_FOUND", "Account not found.", 404);
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) throw new DomainError("FORBIDDEN", "Current password is incorrect.", 403);

  const secret = new Secret({ size: 20 });
  const totp = buildTotp(secret.base32, input.email);
  const pending = encryptMfaSecret(secret.base32);
  const now = new Date();
  await db.collection(COLLECTIONS.staffMfaCredentials).updateOne(
    { userId: input.userId },
    {
      $set: {
        userId: input.userId,
        enabled: false,
        pendingSecretCiphertext: pending,
        recoveryCodeHashes: [],
        updatedAt: now,
      },
      $setOnInsert: { _id: new ObjectId() },
    },
    { upsert: true },
  );

  await recordStaffSecurityEvent({
    eventType: "mfa.enrollment.started",
    actorId: input.userId,
    targetUserId: input.userId,
    outcome: "success",
  });

  return {
    otpauthUri: totp.toString(),
    manualKey: secret.base32,
  };
}

export async function confirmMfaEnrollment(input: { userId: string; otp: string; currentPassword: string }) {
  const db = await getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("NOT_FOUND", "Account not found.", 404);
  const pwOk = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!pwOk) throw new DomainError("FORBIDDEN", "Current password is incorrect.", 403);
  const row = await getMfaCredentials(input.userId);
  if (!row?.pendingSecretCiphertext) {
    throw new DomainError("CONFLICT", "No MFA enrollment in progress.", 409);
  }
  const secretBase32 = decryptMfaSecret(row.pendingSecretCiphertext);
  const totp = buildTotp(secretBase32, user.emailNormalized ?? input.userId);
  const delta = totp.validate({ token: input.otp.replace(/\s/g, ""), window: 1 });
  if (delta === null) throw new DomainError("FORBIDDEN", "Authenticator code is invalid.", 403);

  const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase());
  const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);
  const now = new Date();

  await runInTransaction(async ({ session }) => {
    await db.collection(COLLECTIONS.staffMfaCredentials).updateOne(
      { userId: input.userId },
      {
        $set: {
          enabled: true,
          secretCiphertext: row.pendingSecretCiphertext,
          recoveryCodeHashes,
          enrolledAt: now,
          updatedAt: now,
        },
        $unset: { pendingSecretCiphertext: "" },
      },
      { session },
    );
    await recordStaffSecurityEvent(
      {
        eventType: "mfa.enrollment.completed",
        actorId: input.userId,
        targetUserId: input.userId,
        outcome: "success",
      },
      session,
    );
    await emitNotificationEvent(
      {
        eventType: "security.mfa.enabled",
        entityType: "staff_security",
        entityId: input.userId,
        actorId: input.userId,
      },
      { session },
    );
  });
  scheduleNotificationProcessing();

  return { recoveryCodes };
}

export async function regenerateMfaRecoveryCodes(input: { userId: string; currentPassword: string; otp: string }) {
  const db = await getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("NOT_FOUND", "Account not found.", 404);
  const pwOk = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!pwOk) throw new DomainError("FORBIDDEN", "Current password is incorrect.", 403);

  const creds = await getMfaCredentials(input.userId);
  if (!creds?.enabled || !creds.secretCiphertext) {
    throw new DomainError("CONFLICT", "MFA must be enabled before regenerating recovery codes.", 409);
  }

  const totp = buildTotp(decryptMfaSecret(creds.secretCiphertext), user.emailNormalized);
  const delta = totp.validate({ token: input.otp.replace(/\s/g, ""), window: 1 });
  if (delta === null) throw new DomainError("FORBIDDEN", "Authenticator code is invalid.", 403);

  const recoveryCodes = Array.from({ length: 8 }, () => randomBytes(5).toString("hex").toUpperCase());
  const recoveryCodeHashes = recoveryCodes.map(hashRecoveryCode);

  await runInTransaction(async ({ session }) => {
    const res = await db.collection(COLLECTIONS.staffMfaCredentials).updateOne(
      { userId: input.userId, enabled: true },
      { $set: { recoveryCodeHashes, updatedAt: new Date() } },
      { session },
    );
    if (res.modifiedCount !== 1) throw new DomainError("CONFLICT", "MFA credentials unavailable.", 409);
    await recordStaffSecurityEvent(
      {
        eventType: "mfa.recovery_codes.regenerated",
        actorId: input.userId,
        targetUserId: input.userId,
        outcome: "success",
      },
      session,
    );
  });

  return { recoveryCodes };
}

export async function disableMfa(input: { userId: string; currentPassword: string; otp?: string }) {
  const db = await getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("NOT_FOUND", "Account not found.", 404);
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) throw new DomainError("FORBIDDEN", "Current password is incorrect.", 403);

  const creds = await getMfaCredentials(input.userId);
  if (!creds?.enabled || !creds.secretCiphertext) {
    throw new DomainError("CONFLICT", "MFA is not enabled.", 409);
  }
  const totp = buildTotp(decryptMfaSecret(creds.secretCiphertext), user.emailNormalized);
  const delta = totp.validate({ token: (input.otp ?? "").replace(/\s/g, ""), window: 1 });
  if (delta === null) throw new DomainError("FORBIDDEN", "Authenticator code is required to disable MFA.", 403);

  await db.collection(COLLECTIONS.staffMfaCredentials).updateOne(
    { userId: input.userId },
    {
      $set: { enabled: false, updatedAt: new Date() },
      $unset: { secretCiphertext: "", pendingSecretCiphertext: "" },
    },
  );
  await recordStaffSecurityEvent({
    eventType: "mfa.disabled",
    actorId: input.userId,
    targetUserId: input.userId,
    outcome: "success",
  });
  await emitNotificationEvent({
    eventType: "security.mfa.disabled",
    entityType: "staff_security",
    entityId: input.userId,
    actorId: input.userId,
  });
  scheduleNotificationProcessing();
}

export async function verifyMfaForLogin(input: {
  userId: string;
  email: string;
  otp?: string;
  recoveryCode?: string;
}): Promise<"ok" | "required" | "invalid"> {
  const creds = await getMfaCredentials(input.userId);
  if (!creds?.enabled || !creds.secretCiphertext) return "ok";

  if (!input.otp && !input.recoveryCode) return "required";

  if (input.recoveryCode) {
    const hash = hashRecoveryCode(input.recoveryCode);
    const consumed = await consumeRecoveryCode(input.userId, hash);
    return consumed ? "ok" : "invalid";
  }

  const totp = buildTotp(decryptMfaSecret(creds.secretCiphertext), input.email);
  const delta = totp.validate({ token: (input.otp ?? "").replace(/\s/g, ""), window: 1 });
  return delta === null ? "invalid" : "ok";
}

async function consumeRecoveryCode(userId: string, hash: string): Promise<boolean> {
  return runInTransaction(async ({ session }) => {
    const db = await getDb();
    const row = await db.collection<StaffMfaCredentialDoc>(COLLECTIONS.staffMfaCredentials).findOne({ userId }, { session });
    if (!row?.recoveryCodeHashes.includes(hash)) return false;
    const nextHashes = row.recoveryCodeHashes.filter((h) => h !== hash);
    const res = await db.collection(COLLECTIONS.staffMfaCredentials).updateOne(
      { userId, recoveryCodeHashes: hash },
      { $set: { recoveryCodeHashes: nextHashes, updatedAt: new Date() } },
      { session },
    );
    if (res.modifiedCount === 1) {
      await recordStaffSecurityEvent(
        {
          eventType: "mfa.recovery_code.used",
          actorId: userId,
          targetUserId: userId,
          outcome: "success",
        },
        session,
      );
    }
    return res.modifiedCount === 1;
  });
}

export async function recordMfaLoginFailure(userId: string) {
  const db = await getDb();
  const now = new Date();
  await db.collection(COLLECTIONS.staffMfaLoginChallenges).updateOne(
    { userId, expiresAt: { $gt: now } },
    { $inc: { attempts: 1 } },
    { upsert: true },
  );
}

export async function assertMfaChallengeAllowed(userId: string) {
  const db = await getDb();
  const row = await db.collection(COLLECTIONS.staffMfaLoginChallenges).findOne({
    userId,
    expiresAt: { $gt: new Date() },
  });
  if (row && row.attempts >= MAX_OTP_ATTEMPTS) {
    throw new DomainError("RATE_LIMITED", "Too many MFA attempts. Try again later.", 429);
  }
}

export async function clearMfaLoginChallenge(userId: string, session?: ClientSession) {
  const db = await getDb();
  await db.collection(COLLECTIONS.staffMfaLoginChallenges).deleteMany({ userId }, session ? { session } : undefined);
}