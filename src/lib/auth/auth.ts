import "server-only";
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { z } from "zod";
import { getMongoClient } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { verifyPassword } from "@/lib/auth/password";
import { ROLES, type UserRole } from "@/lib/auth/roles";
import { getEnv } from "@/lib/env";
import { consumeRateLimit } from "@/server/services/rate-limit";
import type { StaffUserDoc } from "@/lib/staff/types";
import { createStaffSession } from "@/server/repositories/staff-sessions";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";
import {
  assertMfaChallengeAllowed,
  clearMfaLoginChallenge,
  recordMfaLoginFailure,
  verifyMfaForLogin,
} from "@/server/services/staff-mfa";

class TooManySignIns extends CredentialsSignin {
  code = "rate_limited";
}

class SignInUnavailable extends CredentialsSignin {
  code = "unavailable";
}

class MfaRequired extends CredentialsSignin {
  code = "mfa_required";
}

const credentialsSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8).max(128),
  otp: z.string().max(32).optional(),
  recoveryCode: z.string().max(64).optional(),
});

const MAX_FAILED_LOGINS = 8;
const LOCKOUT_MS = 15 * 60_000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: MongoDBAdapter(getMongoClient(), {
    databaseName: getEnv().MONGODB_DB,
  }),
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  // Secure cookies follow the public origin. HTTP local and CI hosts stay usable.
  // Auth.js session cookies stay httpOnly with SameSite=Lax. The JWT role is not authorization.
  useSecureCookies: getEnv().APP_URL.startsWith("https://"),
  pages: {
    signIn: "/admin/login",
  },
  providers: [
    Credentials({
      name: "Staff credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        otp: { label: "Authenticator code", type: "text" },
        recoveryCode: { label: "Recovery code", type: "text" },
      },
      authorize: async (credentials) => {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          try {
            await consumeRateLimit(`login:${parsed.data.email}`, 8, 15 * 60_000);
          } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "RATE_LIMITED") {
              throw new TooManySignIns();
            }
            throw error;
          }

          const client = await getMongoClient();
          const db = client.db(getEnv().MONGODB_DB);
          const user = await db.collection<StaffUserDoc>(COLLECTIONS.users).findOne({
            emailNormalized: parsed.data.email,
          });

          if (!user || typeof user.passwordHash !== "string") {
            await recordStaffSecurityEvent({
              eventType: "login.failure",
              outcome: "failure",
              metadata: { reason: "unknown_account" },
            }).catch(() => undefined);
            return null;
          }

          if (user.status !== "ACTIVE") {
            await recordStaffSecurityEvent({
              eventType: "login.failure",
              targetUserId: String(user._id),
              outcome: "blocked",
              metadata: { reason: "inactive" },
            }).catch(() => undefined);
            return null;
          }

          const lockedUntil = user.lockedUntil;
          if (lockedUntil && lockedUntil.getTime() > Date.now()) {
            await recordStaffSecurityEvent({
              eventType: "login.failure",
              targetUserId: String(user._id),
              outcome: "blocked",
              metadata: { reason: "locked" },
            }).catch(() => undefined);
            return null;
          }

          const valid = await verifyPassword(parsed.data.password, user.passwordHash);
          if (!valid) {
            const failed = (user.failedLoginCount ?? 0) + 1;
            const patch: Partial<StaffUserDoc> = {
              failedLoginCount: failed,
              updatedAt: new Date(),
            };
            if (failed >= MAX_FAILED_LOGINS) {
              const lockedUntil = new Date(Date.now() + LOCKOUT_MS);
              patch.lockedUntil = lockedUntil;
              await recordStaffSecurityEvent({
                eventType: "staff.locked",
                targetUserId: String(user._id),
                outcome: "success",
              }).catch(() => undefined);
              const { emitNotificationEvent } = await import("@/server/services/notifications/emit");
              const { scheduleNotificationProcessing } = await import("@/server/services/notifications/schedule");
              await emitNotificationEvent({
                eventType: "security.account.lockout",
                entityType: "staff_user",
                entityId: String(user._id),
                deduplicationKey: `lockout:${String(user._id)}:${lockedUntil.toISOString()}`,
                payload: {},
              }).catch(() => undefined);
              scheduleNotificationProcessing();
            }
            await db.collection(COLLECTIONS.users).updateOne({ _id: user._id }, { $set: patch });
            await recordStaffSecurityEvent({
              eventType: "login.failure",
              targetUserId: String(user._id),
              outcome: "failure",
            }).catch(() => undefined);
            return null;
          }

          const role = user.role as UserRole;
          if (!ROLES.includes(role)) return null;

          await assertMfaChallengeAllowed(String(user._id));
          const mfa = await verifyMfaForLogin({
            userId: String(user._id),
            email: parsed.data.email,
            otp: parsed.data.otp,
            recoveryCode: parsed.data.recoveryCode,
          });
          if (mfa === "required") throw new MfaRequired();
          if (mfa === "invalid") {
            await recordMfaLoginFailure(String(user._id));
            await recordStaffSecurityEvent({
              eventType: "login.mfa.failure",
              targetUserId: String(user._id),
              outcome: "failure",
            }).catch(() => undefined);
            return null;
          }

          const tokenVersion = typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
          const now = new Date();
          await db.collection(COLLECTIONS.users).updateOne(
            { _id: user._id },
            {
              $set: {
                failedLoginCount: 0,
                lockedUntil: null,
                lastLoginAt: now,
                lastActivityAt: now,
                updatedAt: now,
              },
            },
          );

          const { sessionId } = await createStaffSession({
            userId: String(user._id),
            tokenVersion,
          });

          await clearMfaLoginChallenge(String(user._id));
          await recordStaffSecurityEvent({
            eventType: "login.success",
            targetUserId: String(user._id),
            actorId: String(user._id),
            outcome: "success",
          }).catch(() => undefined);

          return {
            id: String(user._id),
            email: parsed.data.email,
            name: typeof user.name === "string" ? user.name : parsed.data.email,
            role,
            tokenVersion,
            staffSessionId: sessionId,
          };
        } catch (error) {
          if (error instanceof CredentialsSignin) throw error;
          console.error("Staff sign-in is unavailable.");
          throw new SignInUnavailable();
        }
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        const role = (user as { role?: UserRole }).role;
        if (role && ROLES.includes(role)) token.role = role;
        token.tokenVersion = (user as { tokenVersion?: number }).tokenVersion ?? 0;
        token.sub = user.id;
        token.staffSessionId = (user as { staffSessionId?: string }).staffSessionId;
      }
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        const role = token.role as UserRole | undefined;
        if (role && ROLES.includes(role)) session.user.role = role;
        session.user.tokenVersion = typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
        session.user.staffSessionId =
          typeof token.staffSessionId === "string" ? token.staffSessionId : undefined;
      }
      return session;
    },
  },
  trustHost: true,
});