import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { beginMfaEnrollment, confirmMfaEnrollment, verifyMfaForLogin } from "@/server/services/staff-mfa";
import { TOTP, Secret } from "otpauth";
import { decryptMfaSecret } from "@/lib/staff/mfa-crypto";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Staff MFA integration", () => {
  let client: MongoClient;
  const userId = new ObjectId().toString();
  const email = `mfa-${Date.now()}@example.com`;
  const password = "MfaTestPass12";

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    await client.db(process.env.MONGODB_DB).collection(COLLECTIONS.users).insertOne({
      _id: new ObjectId(userId),
      emailNormalized: email,
      name: "MFA User",
      role: "EDITOR",
      status: "ACTIVE",
      passwordHash: await hashPassword(password),
      tokenVersion: 0,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  afterAll(async () => {
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.staffMfaCredentials).deleteMany({ userId });
    await db.collection(COLLECTIONS.users).deleteOne({ _id: new ObjectId(userId) });
    await client.close();
  });

  it("enrolls MFA, requires second factor, and rejects recovery replay", async () => {
    await beginMfaEnrollment({ userId, email, currentPassword: password });
    const row = await client.db(process.env.MONGODB_DB).collection(COLLECTIONS.staffMfaCredentials).findOne({ userId });
    const secret = decryptMfaSecret(row!.pendingSecretCiphertext!);
    const totp = new TOTP({ secret: Secret.fromBase32(secret), algorithm: "SHA1", digits: 6, period: 30 });
    const { recoveryCodes } = await confirmMfaEnrollment({
      userId,
      otp: totp.generate(),
      currentPassword: password,
    });
    expect(recoveryCodes.length).toBe(8);
    expect(await verifyMfaForLogin({ userId, email })).toBe("required");
    expect(await verifyMfaForLogin({ userId, email, otp: totp.generate() })).toBe("ok");
    const code = recoveryCodes[0]!;
    expect(await verifyMfaForLogin({ userId, email, recoveryCode: code })).toBe("ok");
    expect(await verifyMfaForLogin({ userId, email, recoveryCode: code })).toBe("invalid");
  });
});