import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, getDiningConfig } from "@/server/repositories/dining";
import {
  createReservationWithAllocation,
  tableDayLockId,
} from "@/server/services/dining-reservation-allocation";
import {
  auditReservationAllocations,
  reconcileReservationAllocations,
} from "@/server/services/dining-allocation-reconcile";
import { buildSlots } from "@/lib/dining/slots";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

function futureDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 21);
  return d.toISOString().slice(0, 10);
}

describe.skipIf(!runIntegration).sequential("Dining allocation legacy compatibility", () => {
  let client: MongoClient;

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
  });

  afterAll(async () => {
    await client?.close();
  });

  it("blocks overlapping booking against legacy reservation without lock interval", async () => {
    bootstrapIntegrationEnv();
    const db = client.db(process.env.MONGODB_DB);
    const date = futureDate();
    const tableId = String(await createTable({ name: `LEG-${Date.now()}`, seats: 4, active: true, sortOrder: 1 }));
    const config = await getDiningConfig();
    const slot = buildSlots(config)[0]!;
    const start = slot.split(":").map(Number);
    const startMinutes = start[0]! * 60 + start[1]!;
    const endMinutes = startMinutes + config.durationMinutes;
    const legacyId = new ObjectId();
    await db.collection(COLLECTIONS.tableReservations).insertOne({
      _id: legacyId,
      code: "LEGACY01",
      guestName: "Legacy Guest",
      email: "legacy@example.com",
      phone: "94771234567",
      date,
      startMinutes,
      endMinutes,
      durationMinutes: config.durationMinutes,
      guests: 2,
      tableId,
      tableName: "Legacy",
      status: "CONFIRMED",
      notes: "",
      locale: "en",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      createReservationWithAllocation({
        guestName: "Overlap",
        email: "overlap@example.com",
        phone: "+94771234568",
        date,
        time: slot,
        guests: 2,
        tableId,
        locale: "en",
      }),
    ).rejects.toThrow(DomainError);

    await db.collection(COLLECTIONS.tableReservations).deleteOne({ _id: legacyId });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });

  it("audits legacy allocation coverage without mutation", async () => {
    bootstrapIntegrationEnv();
    const preflight = await auditReservationAllocations(futureDate());
    expect(preflight.mode).toBe("preflight");
    expect(Array.isArray(preflight.rows)).toBe(true);
  });

  it("applies missing legacy allocation claims idempotently", async () => {
    bootstrapIntegrationEnv();
    const db = client.db(process.env.MONGODB_DB);
    const date = futureDate();
    const tableId = String(await createTable({ name: `LEG2-${Date.now()}`, seats: 2, active: true, sortOrder: 3 }));
    const config = await getDiningConfig();
    const slot = buildSlots(config)[1] ?? "18:30";
    const start = slot.split(":").map(Number);
    const startMinutes = start[0]! * 60 + start[1]!;
    const endMinutes = startMinutes + config.durationMinutes;
    const legacyId = new ObjectId();
    await db.collection(COLLECTIONS.tableReservations).insertOne({
      _id: legacyId,
      code: `LEG${Date.now()}`,
      guestName: "Legacy Apply",
      email: "legacy-apply@example.com",
      phone: "+94771234700",
      date,
      time: slot,
      startMinutes,
      endMinutes,
      durationMinutes: config.durationMinutes,
      guests: 2,
      tableId,
      tableName: "Legacy Apply",
      status: "CONFIRMED",
      notes: "",
      locale: "en",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const actorId = new ObjectId().toString();
    const first = await reconcileReservationAllocations({ fromDate: date, mode: "apply", actorId });
    expect(first.appliedLocks ?? 0).toBeGreaterThan(0);

    const second = await reconcileReservationAllocations({ fromDate: date, mode: "apply", actorId });
    expect(second.appliedAllocations ?? 0).toBeGreaterThan(0);

    const lockId = tableDayLockId(tableId, date);
    const lock = await db
      .collection(COLLECTIONS.diningTableDayLocks)
      .findOne({ _id: lockId as unknown as ObjectId });
    expect(lock?.intervals?.some((i: { reservationId: string }) => i.reservationId === String(legacyId))).toBe(true);
    const allocation = await db.collection(COLLECTIONS.diningTableAllocations).findOne({
      reservationId: String(legacyId),
      status: "ACTIVE",
    });
    expect(allocation).toBeTruthy();

    const third = await reconcileReservationAllocations({ fromDate: date, mode: "apply", actorId });
    expect((third.appliedLocks ?? 0) + (third.appliedAllocations ?? 0)).toBe(0);

    await db.collection(COLLECTIONS.tableReservations).deleteOne({ _id: legacyId });
    await db
      .collection(COLLECTIONS.diningTableDayLocks)
      .deleteOne({ _id: lockId as unknown as ObjectId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ reservationId: String(legacyId) });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  });
});