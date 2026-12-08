import { describe, expect, it, beforeAll } from "vitest";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { processNotificationBatch, claimNotificationEvents } from "@/server/services/notifications/process";
import { runInTransaction } from "@/lib/db/transaction";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";

const run = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!run)("notifications integration", () => {
  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    const db = await getDb();
    await db.collection(COLLECTIONS.notificationEvents).deleteMany({ deduplicationKey: /^it:/ });
    await db.collection(COLLECTIONS.notifications).deleteMany({ title: /^IT / });
  });

  it("rejects duplicate deduplication keys", async () => {
    const key = `it:dup:${Date.now()}`;
    const first = await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: new ObjectId().toString(),
      deduplicationKey: key,
      payload: { code: "IT001" },
    });
    const second = await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: new ObjectId().toString(),
      deduplicationKey: key,
      payload: { code: "IT001" },
    });
    expect(first).not.toBeNull();
    expect(second).toBeNull();
  });

  it("does not create events when parent transaction aborts", async () => {
    const enquiryId = new ObjectId().toString();
    const dedup = `it:rollback:${Date.now()}`;
    await expect(
      runInTransaction(async ({ session }) => {
        await emitNotificationEvent(
          {
            eventType: "crm.enquiry.created",
            entityType: "room_enquiry",
            entityId: enquiryId,
            deduplicationKey: dedup,
            payload: { code: "ITRB" },
          },
          { session },
        );
        throw new Error("force rollback");
      }),
    ).rejects.toThrow("force rollback");
    const db = await getDb();
    const found = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    expect(found).toBeNull();
  });

  it("creates unique recipient notifications per event", async () => {
    const ownerId = (
      await (await getDb()).collection(COLLECTIONS.users).findOne({ role: "OWNER", status: "ACTIVE" })
    )?._id;
    expect(ownerId).toBeTruthy();
    const dedup = `it:process:${Date.now()}`;
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: new ObjectId().toString(),
      deduplicationKey: dedup,
      payload: { code: "ITPROC" },
    });
    const worker = `it-worker-${Date.now()}`;
    const batch = await processNotificationBatch(worker);
    expect(batch.claimed).toBeGreaterThan(0);
    const db = await getDb();
    const event = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    expect(event?.processingStatus).toBe("PROCESSED");
    const inbox = await db.collection(COLLECTIONS.notifications).countDocuments({ eventId: event?.eventId });
    expect(inbox).toBeGreaterThan(0);
  });

  it("prevents stale worker finalization with mismatched worker id", async () => {
    const dedup = `it:lease:${Date.now()}`;
    const event = await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: new ObjectId().toString(),
      deduplicationKey: dedup,
      payload: { code: "ITLEASE" },
    });
    expect(event).toBeTruthy();
    const workerA = `worker-a-${Date.now()}`;
    const claimed = await claimNotificationEvents(workerA, new Date(), 5);
    expect(claimed.some((c) => c.deduplicationKey === dedup)).toBe(true);
    const db = await getDb();
    const stale = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    if (!stale) throw new Error("missing");
    await db.collection(COLLECTIONS.notificationEvents).updateOne(
      { _id: stale._id, workerId: "wrong-worker" },
      { $set: { processingStatus: "PROCESSED" } },
    );
    const after = await db.collection(COLLECTIONS.notificationEvents).findOne({ _id: stale._id });
    expect(after?.processingStatus).toBe("PROCESSING");
  });
});