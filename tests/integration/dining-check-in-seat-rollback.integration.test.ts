import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, getDiningConfig } from "@/server/repositories/dining";
import {
  checkInAndSeatReservation,
  createReservationWithAllocation,
} from "@/server/services/dining-reservation-allocation";
import { buildSlots } from "@/lib/dining/slots";
import * as diningOperations from "@/server/services/dining-operations";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

function futureDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 22);
  return d.toISOString().slice(0, 10);
}

describe.skipIf(!runIntegration)("Check-in and seat forced rollback", () => {
  let client: MongoClient;
  const actorId = new ObjectId().toString();
  const date = futureDate();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (client) await client.close();
  });

  it("rolls back reservation and session when seating fails mid-transaction", async () => {
    const tableId = String(await createTable({ name: `RB-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    const config = await getDiningConfig();
    const time = buildSlots(config)[2] ?? "19:00";
    const created = await createReservationWithAllocation({
      guestName: "Rollback Guest",
      email: "rollback@example.com",
      phone: "+94771234999",
      date,
      time,
      guests: 2,
      tableId,
      locale: "en",
    });

    vi.spyOn(diningOperations, "openTableSession").mockRejectedValueOnce(new Error("forced seating failure"));

    await expect(
      checkInAndSeatReservation({
        id: String(created.reservation._id),
        version: created.reservation.version,
        tableId,
        actorId,
      }),
    ).rejects.toThrow(/forced seating failure/i);

    const db = client.db(process.env.MONGODB_DB);
    const reservation = await db
      .collection(COLLECTIONS.tableReservations)
      .findOne({ _id: created.reservation._id });
    expect(reservation?.status).toBe("CONFIRMED");
    expect(reservation?.operational?.checkedInAt).toBeUndefined();

    const sessions = await db.collection(COLLECTIONS.diningTableSessions).countDocuments({ tableId });
    expect(sessions).toBe(0);

    const events = await db.collection(COLLECTIONS.notificationEvents).countDocuments({
      entityType: "dining_reservation",
      entityId: String(created.reservation._id),
      eventType: "dining.reservation.checked_in",
    });
    expect(events).toBe(0);

    await db.collection(COLLECTIONS.diningTableDayLocks).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ _id: created.reservation._id });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });
});