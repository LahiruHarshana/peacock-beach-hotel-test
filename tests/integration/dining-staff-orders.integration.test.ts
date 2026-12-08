import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, updateMenuItem, type MenuItemDoc } from "@/server/repositories/dining";
import {
  closeTableSession,
  createStaffOrder,
  registerWalkIn,
  transitionKitchenOrderStatus,
} from "@/server/services/dining-operations";
import { findActiveSessionForTable } from "@/server/repositories/dining-sessions";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Staff orders integration", () => {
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
    tableId = String(await createTable({ name: `SO-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    await registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Order Party" });
    const active = await findActiveSessionForTable(tableId);
    sessionId = String(active!._id);

    const existing = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ published: true });
    if (existing) {
      menuItemId = String(existing._id);
      if (existing.orderable === false) {
        await updateMenuItem(menuItemId, { version: existing.version, orderable: true });
      }
    } else {
      const inserted = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).insertOne({
        _id: new ObjectId(),
        name: { en: "IT Soup", ru: "IT Soup" },
        description: { en: "", ru: "" },
        price: 12.5,
        currency: "USD",
        category: "food",
        published: true,
        orderable: true,
        optionGroups: [],
        sortOrder: 999,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as MenuItemDoc);
      menuItemId = String(inserted.insertedId);
    }
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.diningOrders).deleteMany({ tableSessionId: sessionId });
    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    if (tableId) await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
    await client.close();
  });

  it("creates a staff order with server pricing and price snapshots", async () => {
    const order = await createStaffOrder({
      tableSessionId: sessionId,
      actorId,
      items: [{ menuItemId, quantity: 2, selections: [] }],
      idempotencyKey: `it-${Date.now()}`,
    });
    expect(order.source).toBe("STAFF");
    expect(order.total).toBeGreaterThan(0);
    expect(order.items[0]?.unitPrice).toBeGreaterThan(0);
    expect(order.items[0]?.lineTotal).toBe(order.items[0]!.unitPrice * 2);
    expect(order.tableSessionId).toBe(sessionId);
  });

  it("rejects idempotency key reuse with different items", async () => {
    const key = `mismatch-${Date.now()}`;
    await createStaffOrder({
      tableSessionId: sessionId,
      actorId,
      items: [{ menuItemId, quantity: 1, selections: [] }],
      idempotencyKey: key,
    });
    await expect(
      createStaffOrder({
        tableSessionId: sessionId,
        actorId,
        items: [{ menuItemId, quantity: 2, selections: [] }],
        idempotencyKey: key,
      }),
    ).rejects.toThrow(/different order items/i);
  });

  it("returns the same order for duplicate idempotency keys", async () => {
    const key = `dup-${Date.now()}`;
    const first = await createStaffOrder({
      tableSessionId: sessionId,
      actorId,
      items: [{ menuItemId, quantity: 1, selections: [] }],
      idempotencyKey: key,
    });
    const second = await createStaffOrder({
      tableSessionId: sessionId,
      actorId,
      items: [{ menuItemId, quantity: 1, selections: [] }],
      idempotencyKey: key,
    });
    expect(String(second._id)).toBe(String(first._id));
  });

  it("rejects unavailable menu items", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const dish = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuItemId) });
    expect(dish).toBeTruthy();
    await updateMenuItem(menuItemId, { version: dish!.version, orderable: false });
    await expect(
      createStaffOrder({
        tableSessionId: sessionId,
        actorId,
        items: [{ menuItemId, quantity: 1, selections: [] }],
      }),
    ).rejects.toThrow(/unavailable/i);
    const reopened = await db.collection<MenuItemDoc>(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuItemId) });
    await updateMenuItem(menuItemId, { version: reopened!.version, orderable: true });
  });

  async function completeAllOpenOrders() {
    const db = client.db(process.env.MONGODB_DB);
    let open = await db
      .collection(COLLECTIONS.diningOrders)
      .find({ tableSessionId: sessionId, status: { $in: ["RECEIVED", "PREPARING", "READY"] } })
      .toArray();
    while (open.length > 0) {
      for (const row of open) {
        if (row.status === "RECEIVED") {
          await transitionKitchenOrderStatus({
            id: String(row._id),
            status: "PREPARING",
            version: row.version,
            actorId,
          });
        } else if (row.status === "PREPARING") {
          const mid = await db.collection(COLLECTIONS.diningOrders).findOne({ _id: row._id });
          await transitionKitchenOrderStatus({
            id: String(row._id),
            status: "READY",
            version: mid!.version,
            actorId,
          });
        } else if (row.status === "READY") {
          const ready = await db.collection(COLLECTIONS.diningOrders).findOne({ _id: row._id });
          await transitionKitchenOrderStatus({
            id: String(row._id),
            status: "COMPLETED",
            version: ready!.version,
            actorId,
          });
        }
      }
      open = await db
        .collection(COLLECTIONS.diningOrders)
        .find({ tableSessionId: sessionId, status: { $in: ["RECEIVED", "PREPARING", "READY"] } })
        .toArray();
    }
  }

  it("blocks session closure while kitchen orders are open", async () => {
    const order = await createStaffOrder({
      tableSessionId: sessionId,
      actorId,
      items: [{ menuItemId, quantity: 1, selections: [] }],
    });
    await expect(closeTableSession({ sessionId, actorId })).rejects.toThrow(/kitchen orders/i);
    await completeAllOpenOrders();
    const latest = await client.db(process.env.MONGODB_DB).collection(COLLECTIONS.diningOrders).findOne({ _id: order._id });
    expect(latest?.status).toBe("COMPLETED");
    await expect(closeTableSession({ sessionId, actorId })).resolves.toBeTruthy();
  });
});