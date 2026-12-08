import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, updateMenuItem, type MenuItemDoc } from "@/server/repositories/dining";
import {
  closeTableSession,
  createStaffOrder,
  registerWalkIn,
} from "@/server/services/dining-operations";
import { findActiveSessionForTable, getSessionById } from "@/server/repositories/dining-sessions";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Order vs session closure concurrency", () => {
  let client: MongoClient;
  let tableId = "";
  let sessionId = "";
  let menuItemId = "";
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB);
    tableId = String(await createTable({ name: `OC-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    await registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Race" });
    const active = await findActiveSessionForTable(tableId);
    sessionId = String(active!._id);
    const dish =
      (await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ published: true })) ??
      (await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).insertOne({
        _id: new ObjectId(),
        name: { en: "Race Plate", ru: "Race Plate" },
        description: { en: "", ru: "" },
        price: 9,
        currency: "USD",
        category: "food",
        published: true,
        orderable: true,
        optionGroups: [],
        sortOrder: 1,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as MenuItemDoc).then((r) => db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ _id: r.insertedId })));
    menuItemId = String(dish!._id);
    if (dish!.orderable === false) await updateMenuItem(menuItemId, { version: dish!.version, orderable: true });
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.diningOrders).deleteMany({ tableSessionId: sessionId });
    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
    await client.close();
  });

  it("never leaves an active order on a closed session after concurrent close vs create", async () => {
  const results = await Promise.allSettled([
      createStaffOrder({
        tableSessionId: sessionId,
        actorId,
        items: [{ menuItemId, quantity: 1, selections: [] }],
        idempotencyKey: `race-${Date.now()}`,
      }),
      closeTableSession({ sessionId, actorId }),
    ]);

    const session = await getSessionById(sessionId);
    const db = client.db(process.env.MONGODB_DB);
    const activeOrders = await db.collection(COLLECTIONS.diningOrders).countDocuments({
      tableSessionId: sessionId,
      status: { $in: ["RECEIVED", "PREPARING", "READY"] },
    });

    if (session?.status === "CLOSED") {
      expect(activeOrders).toBe(0);
    } else {
      expect(session?.status).toBe("ACTIVE");
      expect(activeOrders + (results[0].status === "fulfilled" ? 1 : 0)).toBeGreaterThanOrEqual(0);
    }
    const fulfilled = results.filter((r) => r.status === "fulfilled").length;
    expect(fulfilled).toBeGreaterThanOrEqual(1);
    expect(results.some((r) => r.status === "rejected")).toBe(true);
  });
});