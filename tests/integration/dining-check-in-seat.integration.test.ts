import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, getDiningConfig } from "@/server/repositories/dining";
import {
  checkInAndSeatReservation,
  createReservationWithAllocation,
} from "@/server/services/dining-reservation-allocation";
import { registerWalkIn } from "@/server/services/dining-operations";
import { buildSlots } from "@/lib/dining/slots";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

function futureDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 18);
  return d.toISOString().slice(0, 10);
}

describe.skipIf(!runIntegration)("Check-in and seat integration", () => {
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
    if (client) await client.close();
  });

  it("seats a confirmed reservation and sets SEATED status", async () => {
    const tableId = String(await createTable({ name: `CI-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    const config = await getDiningConfig();
    const time = buildSlots(config)[2] ?? "19:00";
    const created = await createReservationWithAllocation({
      guestName: "Check In Guest",
      email: "check-in@example.com",
      phone: "+94771234600",
      date,
      time,
      guests: 2,
      tableId,
      locale: "en",
    });

    const session = await checkInAndSeatReservation({
      id: String(created.reservation._id),
      version: created.reservation.version,
      tableId,
      actorId,
    });
    expect(session.status).toBe("ACTIVE");

    const db = client.db(process.env.MONGODB_DB);
    const reservation = await db
      .collection(COLLECTIONS.tableReservations)
      .findOne({ _id: created.reservation._id });
    expect(reservation?.status).toBe("SEATED");
    expect(reservation?.operational?.checkedInAt).toBeTruthy();

    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ _id: created.reservation._id });
    await db.collection(COLLECTIONS.diningTableDayLocks).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });

  it("rejects duplicate check-in and seat", async () => {
    const tableId = String(await createTable({ name: `CI2-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    const config = await getDiningConfig();
    const time = buildSlots(config)[3] ?? "19:30";
    const created = await createReservationWithAllocation({
      guestName: "Dup Seat",
      email: "dup-seat@example.com",
      phone: "+94771234601",
      date,
      time,
      guests: 2,
      tableId,
      locale: "en",
    });

    await checkInAndSeatReservation({
      id: String(created.reservation._id),
      version: created.reservation.version,
      tableId,
      actorId,
    });

    const db = client.db(process.env.MONGODB_DB);
    const afterFirst = await db
      .collection(COLLECTIONS.tableReservations)
      .findOne({ _id: created.reservation._id });

    await expect(
      checkInAndSeatReservation({
        id: String(created.reservation._id),
        version: afterFirst!.version,
        tableId,
        actorId,
      }),
    ).rejects.toThrow(DomainError);

    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ _id: created.reservation._id });
    await db.collection(COLLECTIONS.diningTableDayLocks).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });

  it("rejects seating when table already has walk-in session", async () => {
    const tableId = String(await createTable({ name: `CI3-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    await registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Walk" });
    const config = await getDiningConfig();
    const time = buildSlots(config)[4] ?? "20:00";
    const created = await createReservationWithAllocation({
      guestName: "Blocked",
      email: "blocked@example.com",
      phone: "+94771234602",
      date,
      time,
      guests: 2,
      tableId,
      locale: "en",
    });

    await expect(
      checkInAndSeatReservation({
        id: String(created.reservation._id),
        version: created.reservation.version,
        tableId,
        actorId,
      }),
    ).rejects.toThrow(/active seating session/i);

    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.diningTableSessions).deleteMany({ tableId });
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ _id: created.reservation._id });
    await db.collection(COLLECTIONS.diningTableDayLocks).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });
});