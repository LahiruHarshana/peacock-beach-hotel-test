import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, updateMenuItem, type MenuItemDoc } from "@/server/repositories/dining";
import { createStaffOrder, registerWalkIn } from "@/server/services/dining-operations";
import { findActiveSessionForTable } from "@/server/repositories/dining-sessions";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Menu availability vs staff order concurrency", () => {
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
    tableId = String(await createTable({ name: `MenuRace-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    await registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Menu race" });
    sessionId = String((await findActiveSessionForTable(tableId))!._id);
    const inserted = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).insertOne({
      _id: new ObjectId(),
      name: { en: "Concurrent Dish", ru: "Concurrent Dish" },
      description: { en: "", ru: "" },
      price: 12,
      currency: "USD",
      category: "food",
      published: true,
      orderable: true,
      optionGroups: [],
      sortOrder: 1,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as MenuItemDoc);
    menuItemId = String(inserted.insertedId);
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.diningOrders).deleteMany({ tableSessionId: sessionId });
    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
    await db.collection(COLLECTIONS.menuItems).deleteOne({ _id: new ObjectId(menuItemId) });
    await client.close();
  });

  it("does not create an order after menu item is marked unavailable", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const item = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuItemId) });
    await updateMenuItem(menuItemId, { version: item!.version, orderable: false });

    await expect(
      createStaffOrder({
        actorId,
        tableSessionId: sessionId,
        idempotencyKey: `menu-race-${Date.now()}`,
        items: [{ menuItemId, quantity: 1, selections: [] }],
      }),
    ).rejects.toThrow();

    const orders = await db.collection(COLLECTIONS.diningOrders).countDocuments({
      tableSessionId: sessionId,
      "items.menuItemId": menuItemId,
    });
    expect(orders).toBe(0);
  });
});