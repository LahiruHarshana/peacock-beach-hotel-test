import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createTable, getDiningConfig } from "@/server/repositories/dining";
import { createReservationWithAllocation } from "@/server/services/dining-reservation-allocation";
import { registerWalkIn } from "@/server/services/dining-operations";
import { hotelNowMinutes, hotelTodayDateString } from "@/lib/admin/timezone";
import { buildSlots } from "@/lib/dining/slots";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Walk-in occupancy window", () => {
  let client: MongoClient;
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

  it("blocks walk-in when a reservation overlaps the configured seating duration window", async () => {
    const tableId = String(await createTable({ name: `WI-${Date.now()}`, seats: 4, active: true, sortOrder: 2 }));
    const date = hotelTodayDateString();
    const config = await getDiningConfig();
    const nowMin = hotelNowMinutes();
    const slot =
      buildSlots(config).find((time) => {
        const [h, m] = time.split(":").map(Number);
        const minutes = h * 60 + m;
        return minutes > nowMin && minutes < nowMin + config.durationMinutes;
      }) ?? buildSlots(config).slice(-1)[0]!;

    await createReservationWithAllocation({
      guestName: "Soon Guest",
      email: "soon@example.com",
      phone: "+94771234800",
      date,
      time: slot,
      guests: 2,
      tableId,
      locale: "en",
    });

    await expect(
      registerWalkIn({ tableId, guestCount: 2, actorId, guestDisplayName: "Walk Now" }),
    ).rejects.toThrow(DomainError);

    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.tableReservations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTableDayLocks).deleteMany({ tableId });
    await db.collection(COLLECTIONS.diningTableAllocations).deleteMany({ tableId, date });
    await db.collection(COLLECTIONS.diningTables).deleteOne({ _id: new ObjectId(tableId) });
    expect(config.durationMinutes).toBeGreaterThan(0);
  });
});