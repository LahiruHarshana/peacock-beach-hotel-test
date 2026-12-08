import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { verifyPassword } from "@/lib/auth/password";
import { DomainError } from "@/lib/errors/api";
import { verifyMfaForLogin } from "@/server/services/staff-mfa";

const STEP_UP_TTL_MS = 5 * 60_000;

export async function verifyStepUpCredentials(input: {
  userId: string;
  email: string;
  confirmPassword: string;
  confirmOtp?: string;
  confirmRecoveryCode?: string;
  scope: string;
}): Promise<void> {
  const db = await getDb();
  const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(input.userId) });
  if (!user?.passwordHash) throw new DomainError("UNAUTHORIZED", "Authentication required.", 401);
  const ok = await verifyPassword(input.confirmPassword, user.passwordHash);
  if (!ok) throw new DomainError("FORBIDDEN", "Recent password verification failed.", 403);

  const mfa = await verifyMfaForLogin({
    userId: input.userId,
    email: input.email,
    otp: input.confirmOtp,
    recoveryCode: input.confirmRecoveryCode,
  });
  if (mfa === "required") {
    throw new DomainError("FORBIDDEN", "Multi-factor authentication is required for this action.", 403);
  }
  if (mfa === "invalid") {
    throw new DomainError("FORBIDDEN", "Multi-factor verification failed.", 403);
  }

  const now = new Date();
  await db.collection(COLLECTIONS.staffStepUpProofs).updateOne(
    { userId: input.userId, scope: input.scope },
    {
      $set: {
        userId: input.userId,
        scope: input.scope,
        verifiedAt: now,
        expiresAt: new Date(now.getTime() + STEP_UP_TTL_MS),
      },
    },
    { upsert: true },
  );
}

export async function assertRecentStepUp(userId: string, scope: string): Promise<void> {
  const db = await getDb();
  const row = await db.collection(COLLECTIONS.staffStepUpProofs).findOne({
    userId,
    scope,
    expiresAt: { $gt: new Date() },
  });
  if (!row) {
    throw new DomainError("FORBIDDEN", "Recent authentication is required for this action.", 403);
  }
}