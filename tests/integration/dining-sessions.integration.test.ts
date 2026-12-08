import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable } from "@/server/repositories/dining";
import { openTableSession, registerWalkIn } from "@/server/services/dining-operations";
import { findActiveSessionForTable } from "@/server/repositories/dining-sessions";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Dining sessions integration", () => {
  let client: MongoClient;
  let tableId = "";
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    tableId = String(await createTable({ name: `IT-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    if (tableId) await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
    await client.close();
  });

  it("opens a single active session per table", async () => {
    await registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Party" });
    const active = await findActiveSessionForTable(tableId);
    expect(active?.guestCount).toBe(2);
    await expect(
      openTableSession({ tableId, guestCount: 2, source: "WALK_IN", actorId }),
    ).rejects.toThrow(/active seating session/i);
  });
});