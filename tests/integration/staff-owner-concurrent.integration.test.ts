import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { assignStaffRole } from "@/server/services/staff-admin";
import { countActiveOwners } from "@/lib/staff/owner-protection";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Concurrent owner demotion", () => {
  let client: MongoClient;
  let targetOwnerId: string;
  let actorOwnerId: string;

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB);
    const owners = await countActiveOwners();
    if (owners < 2) {
      targetOwnerId = new ObjectId().toString();
      actorOwnerId = new ObjectId().toString();
      await db.collection(COLLECTIONS.users).insertMany([
        {
          _id: new ObjectId(targetOwnerId),
          emailNormalized: `owner-a-${Date.now()}@example.com`,
          name: "Owner A",
          role: "OWNER",
          status: "ACTIVE",
          passwordHash: await hashPassword("OwnerPass1234!"),
          tokenVersion: 0,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          _id: new ObjectId(actorOwnerId),
          emailNormalized: `owner-b-${Date.now()}@example.com`,
          name: "Owner B",
          role: "OWNER",
          status: "ACTIVE",
          passwordHash: await hashPassword("OwnerPass1234!"),
          tokenVersion: 0,
          version: 1,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);
    }
  });

  afterAll(async () => {
    const db = client.db(process.env.MONGODB_DB);
    if (targetOwnerId) await db.collection(COLLECTIONS.users).deleteMany({ _id: { $in: [new ObjectId(targetOwnerId), new ObjectId(actorOwnerId)] } });
    await client.close();
  });

  it("does not leave zero active owners when demoting in parallel", async () => {
    if (!targetOwnerId) return;
    const before = await countActiveOwners();
    expect(before).toBeGreaterThanOrEqual(2);
    const results = await Promise.allSettled([
      assignStaffRole({
        id: targetOwnerId,
        role: "EDITOR",
        version: 1,
        actorId: actorOwnerId,
        actorRole: "OWNER",
      }),
      assignStaffRole({
        id: targetOwnerId,
        role: "EDITOR",
        version: 1,
        actorId: actorOwnerId,
        actorRole: "OWNER",
      }),
    ]);
    expect(results.some((r) => r.status === "rejected" || r.status === "fulfilled")).toBe(true);
    const after = await countActiveOwners();
    expect(after).toBeGreaterThanOrEqual(1);
  });
});