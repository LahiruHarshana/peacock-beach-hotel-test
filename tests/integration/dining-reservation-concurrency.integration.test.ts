import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, getDiningConfig } from "@/server/repositories/dining";
import { createReservationWithAllocation } from "@/server/services/dining-reservation-allocation";
import { createReservationTransactional } from "@/server/services/dining-operations";
import { buildSlots } from "@/lib/dining/slots";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

function futureDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  return d.toISOString().slice(0, 10);
}

describe.skipIf(!runIntegration).sequential("Dining reservation concurrency", () => {
  let client: MongoClient;
  const date = futureDate();
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.close();
  });

  async function createConcurrencyFixture() {
    bootstrapIntegrationEnv();
    const tableId = String(await createTable({ name: `RS-${Date.now()}`, seats: 4, active: true, sortOrder: 99 }));
    const config = await getDiningConfig();
    const slotTime = buildSlots(config)[0] ?? "18:00";
    return { tableId, slotTime };
  }

  async function cleanupFixture(tableId: string) {
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db
      .collection(COLLECTIONS.diningTableDayLocks)
      .deleteOne({ _id: `${tableId}|${date}` as unknown as ObjectId });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
  }

  const guestBase = {
    guestName: "Concurrency Guest",
    phone: "+94771234567",
    date,
    guests: 2,
    locale: "en" as const,
  };

  async function activeReservationCount(tableId: string) {
    const db = client.db(process.env.MONGODB_DB);
    return db.collection(COLLECTIONS.tableReservations).countDocuments({
      tableId,
      date,
      status: { $in: ["CONFIRMED", "SEATED"] },
    });
  }

  it("allows only one winner for simultaneous public reservations", async () => {
    const { tableId, slotTime } = await createConcurrencyFixture();
    try {
      const attempts = await Promise.allSettled([
        createReservationWithAllocation({
          ...guestBase,
          email: "a@example.com",
          time: slotTime,
          tableId,
          source: "public",
        }),
        createReservationWithAllocation({
          ...guestBase,
          email: "b@example.com",
          time: slotTime,
          tableId,
          source: "public",
        }),
      ]);

      const fulfilled = attempts.filter((item) => item.status === "fulfilled");
      const rejected = attempts.filter((item) => item.status === "rejected");
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      const failure = rejected[0] as PromiseRejectedResult;
      expect(failure.reason).toBeInstanceOf(DomainError);
      expect((failure.reason as DomainError).status).toBe(409);
      expect(await activeReservationCount(tableId)).toBe(1);
      const db = client.db(process.env.MONGODB_DB);
      const allocations = await db
        .collection(COLLECTIONS.diningTableAllocations)
        .countDocuments({ tableId, date, status: "ACTIVE" });
      expect(allocations).toBe(1);
    } finally {
      await cleanupFixture(tableId);
    }
  });

  it("prevents simultaneous public and admin reservations on the same slot", async () => {
    const { tableId, slotTime } = await createConcurrencyFixture();
    try {
      const attempts = await Promise.allSettled([
        createReservationWithAllocation({
          ...guestBase,
          email: "pub@example.com",
          time: slotTime,
          tableId,
          source: "public",
        }),
        createReservationTransactional({
          ...guestBase,
          email: "admin@example.com",
          time: slotTime,
          tableId,
          actorId,
          notes: "",
        }),
      ]);
      const fulfilled = attempts.filter((item) => item.status === "fulfilled");
      expect(fulfilled.length).toBe(1);
      expect(await activeReservationCount(tableId)).toBe(1);
    } finally {
      await cleanupFixture(tableId);
    }
  });

  it("permits adjacent non-overlapping reservations", async () => {
    const { tableId } = await createConcurrencyFixture();
    try {
      const config = await getDiningConfig();
      const slots = buildSlots(config);
      const first = slots[0]!;
      const minuteIndex = slots.findIndex((value) => value === first);
      const second = slots[minuteIndex + Math.ceil(config.durationMinutes / config.slotMinutes)];
      expect(second).toBeTruthy();

      await createReservationWithAllocation({
        ...guestBase,
        time: first,
        email: "first@example.com",
        tableId,
      });
      await createReservationWithAllocation({
        ...guestBase,
        time: second!,
        email: "second@example.com",
        tableId,
      });
      expect(await activeReservationCount(tableId)).toBe(2);
    } finally {
      await cleanupFixture(tableId);
    }
  });
});