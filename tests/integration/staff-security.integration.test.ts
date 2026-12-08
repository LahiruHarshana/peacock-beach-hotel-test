import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createStaffAccount, assignStaffRole, setStaffAccountStatus } from "@/server/services/staff-admin";
import { completePasswordResetWithToken } from "@/server/services/staff-admin";
import { generatePasswordResetToken } from "@/lib/staff/password-reset-token";
import { DomainError } from "@/lib/errors/api";
import { countActiveOwners } from "@/lib/staff/owner-protection";
const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Staff security integration", () => {
  let client: MongoClient;
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.users).insertOne({
      _id: new ObjectId(actorId),
      emailNormalized: `owner-int-${Date.now()}@example.com`,
      name: "Integration Owner",
      role: "OWNER",
      status: "ACTIVE",
      passwordHash: await hashPassword("OwnerPass1234!"),
      tokenVersion: 0,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });

  afterAll(async () => {
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.users).deleteMany({ createdBy: actorId });
    await db.collection(COLLECTIONS.staffSecurityEvents).deleteMany({ actorId });
    await client.close();
  });

  it("rejects unauthorized role self-escalation shape via assignStaffRole", async () => {
    const created = await createStaffAccount({
      email: `staff-${Date.now()}@example.com`,
      name: "Staff A",
      role: "EDITOR",
      actorId,
      actorRole: "OWNER",
    });
    await expect(
      assignStaffRole({
        id: actorId,
        role: "EDITOR",
        version: 1,
        actorId,
        actorRole: "OWNER",
      }),
    ).rejects.toThrow(DomainError);
    expect(created.staff.id).toBeTruthy();
  });

  it("blocks self-deactivation of OWNER account", async () => {
    await expect(
      setStaffAccountStatus({
        id: actorId,
        status: "INACTIVE",
        version: 1,
        actorId,
        actorRole: "OWNER",
      }),
    ).rejects.toThrow(/cannot deactivate your own account/i);
    expect(await countActiveOwners()).toBeGreaterThanOrEqual(1);
  });

  it("completes password reset token once", async () => {
    const created = await createStaffAccount({
      email: `reset-${Date.now()}@example.com`,
      name: "Reset User",
      role: "GUEST_RELATIONS",
      actorId,
      actorRole: "OWNER",
    });
    const { raw, hash } = generatePasswordResetToken();
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.staffPasswordResetTokens).insertOne({
      _id: new ObjectId(),
      userId: created.staff.id,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 60_000),
      createdBy: actorId,
      createdAt: new Date(),
    });
    await completePasswordResetWithToken({ token: raw, newPassword: "NewSecurePass10" });
    await expect(
      completePasswordResetWithToken({ token: raw, newPassword: "AnotherPass100" }),
    ).rejects.toThrow(DomainError);
  });
});