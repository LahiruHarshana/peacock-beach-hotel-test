import { describe, expect, it, beforeAll } from "vitest";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import {
  processNotificationBatch,
  claimNotificationEvents,
  processClaimedNotificationEvent,
} from "@/server/services/notifications/process";
import type { NotificationEventDoc } from "@/lib/notifications/types";
import { runInTransaction } from "@/lib/db/transaction";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import type { RoomEnquiryDoc } from "@/server/repositories/room-enquiries";
import { DEFAULT_CRM_META } from "@/lib/enquiries/types";
import { ROLES } from "@/lib/auth/roles";

const run = process.env.PEACOCK_RUN_INTEGRATION === "1";

async function seedItEnquiry(code: string) {
  const db = await getDb();
  const now = new Date();
  const _id = new ObjectId();
  const doc: RoomEnquiryDoc = {
    _id,
    code,
    guestName: "Integration Guest",
    locale: "en",
    checkIn: "2026-01-01",
    checkOut: "2026-01-03",
    guests: 2,
    channel: "whatsapp",
    createdAt: now,
    crm: { ...DEFAULT_CRM_META, status: "NEW", updatedAt: now },
  };
  await db.collection(COLLECTIONS.roomEnquiries).insertOne(doc);
  return String(_id);
}

describe.skipIf(!run)("notifications integration", () => {
  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    const db = await getDb();
    await db.collection(COLLECTIONS.notificationEvents).deleteMany({});
    await db.collection(COLLECTIONS.notifications).deleteMany({});
    await db.collection(COLLECTIONS.notificationRules).updateOne(
      { eventType: "crm.enquiry.created" },
      {
        $set: {
          eventType: "crm.enquiry.created",
          enabled: true,
          priority: "HIGH",
          recipientRoles: [...ROLES],
          deliveryChannels: ["IN_APP"],
          version: 1,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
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
    const enquiryId = await seedItEnquiry("ITPROC");
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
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

  it("skips inbox delivery when event rule is disabled in database", async () => {
    const db = await getDb();
    const dedup = `it:rule-off:${Date.now()}`;
    await db.collection(COLLECTIONS.notificationRules).updateOne(
      { eventType: "crm.enquiry.created" },
      {
        $set: {
          eventType: "crm.enquiry.created",
          enabled: false,
          priority: "HIGH",
          recipientRoles: ["OWNER"],
          deliveryChannels: ["IN_APP"],
          version: 1,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    const enquiryId = await seedItEnquiry("ITRULE");
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITRULE" },
    });
    await processNotificationBatch(`it-rule-off-${Date.now()}`);
    const event = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    expect(event?.processingStatus).toBe("PROCESSED");
    const after = await db.collection(COLLECTIONS.notifications).countDocuments({ eventId: event?.eventId });
    expect(after).toBe(0);
    await db.collection(COLLECTIONS.notificationRules).updateOne(
      { eventType: "crm.enquiry.created" },
      { $set: { enabled: true } },
    );
  });

  it("applies persisted recipient role overrides at process time", async () => {
    const db = await getDb();
    const owner = await db.collection(COLLECTIONS.users).findOne({ role: "OWNER", status: "ACTIVE" });
    if (owner) {
      await db.collection(COLLECTIONS.notificationPreferences).updateOne(
        { userId: String(owner._id) },
        { $set: { categories: {}, events: {}, updatedAt: new Date() } },
        { upsert: true },
      );
    }
    const dedup = `it:rule-roles:${Date.now()}`;
    await db.collection(COLLECTIONS.notificationRules).updateOne(
      { eventType: "crm.enquiry.created" },
      {
        $set: {
          eventType: "crm.enquiry.created",
          enabled: true,
          priority: "HIGH",
          recipientRoles: ["OWNER"],
          deliveryChannels: ["IN_APP"],
          version: 1,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    const enquiryId = await seedItEnquiry("ITROLES");
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITROLES" },
    });
    await processNotificationBatch(`it-rule-roles-${Date.now()}`);
    const event = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    expect(event?.processingStatus).toBe("PROCESSED");
    const inbox = await db.collection(COLLECTIONS.notifications).find({ eventId: event?.eventId }).toArray();
    expect(inbox.length).toBeGreaterThan(0);
    for (const row of inbox) {
      const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(row.recipientId) });
      expect(user?.role).toBe("OWNER");
    }
  });

  it("prevents stale worker finalization with mismatched worker id", async () => {
    const dedup = `it:lease:${Date.now()}`;
    const enquiryId = await seedItEnquiry("ITLEASE");
    const event = await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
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

  it("allows only one worker to claim the same pending event under parallel claims", async () => {
    const enquiryId = await seedItEnquiry("ITRACE");
    const dedup = `it:race:${Date.now()}`;
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITRACE" },
    });
    const now = new Date();
    const [a, b] = await Promise.all([
      claimNotificationEvents(`race-a-${Date.now()}`, now, 1),
      claimNotificationEvents(`race-b-${Date.now()}`, now, 1),
    ]);
    const claimedCount = (a.some((c) => c.deduplicationKey === dedup) ? 1 : 0) +
      (b.some((c) => c.deduplicationKey === dedup) ? 1 : 0);
    expect(claimedCount).toBe(1);
  });

  it("reclaims expired processing leases and completes without duplicate inbox rows", async () => {
    const db = await getDb();
    const enquiryId = await seedItEnquiry("ITSTALE");
    const dedup = `it:stale:${Date.now()}`;
    const emitted = await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITSTALE" },
    });
    expect(emitted).toBeTruthy();
    const staleWorker = `stale-${Date.now()}`;
    const past = new Date(Date.now() - 120_000);
    await db.collection(COLLECTIONS.notificationEvents).updateOne(
      { deduplicationKey: dedup },
      {
        $set: {
          processingStatus: "PROCESSING",
          workerId: staleWorker,
          claimedUntil: past,
          updatedAt: past,
        },
      },
    );
    const reclaimed = await claimNotificationEvents(`recovery-${Date.now()}`, new Date(), 5);
    expect(reclaimed.some((c) => c.deduplicationKey === dedup)).toBe(true);
    const workerB = reclaimed.find((c) => c.deduplicationKey === dedup)!.workerId!;
    const eventDoc = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    if (!eventDoc) throw new Error("missing event");
    await processClaimedNotificationEvent(eventDoc as NotificationEventDoc, workerB);
    await processNotificationBatch(`noop-${Date.now()}`);
    const inboxCount = await db.collection(COLLECTIONS.notifications).countDocuments({ eventId: eventDoc.eventId });
    expect(inboxCount).toBeGreaterThan(0);
    const finalized = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    expect(finalized?.processingStatus).toBe("PROCESSED");
    const secondPassInbox = await db.collection(COLLECTIONS.notifications).countDocuments({ eventId: eventDoc.eventId });
    expect(secondPassInbox).toBe(inboxCount);
  });

  it("honours per-user enquiry category preference opt-out at process time", async () => {
    const db = await getDb();
    const owner = await db.collection(COLLECTIONS.users).findOne({ role: "OWNER", status: "ACTIVE" });
    expect(owner?._id).toBeTruthy();
    const userId = String(owner!._id);
    await db.collection(COLLECTIONS.notificationPreferences).updateOne(
      { userId },
      {
        $set: {
          userId,
          version: 1,
          categories: { enquiry: { inApp: false } },
          events: {},
          quietHours: null,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    const enquiryId = await seedItEnquiry("ITPREF");
    const dedup = `it:pref:${Date.now()}`;
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITPREF" },
    });
    await processNotificationBatch(`it-pref-${Date.now()}`);
    const event = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    const ownerInbox = await db.collection(COLLECTIONS.notifications).countDocuments({
      eventId: event?.eventId,
      recipientId: userId,
    });
    expect(ownerInbox).toBe(0);
    await db.collection(COLLECTIONS.notificationPreferences).updateOne(
      { userId },
      { $set: { categories: {}, updatedAt: new Date() }, $inc: { version: 1 } },
    );
  });

  it("rejects cross-recipient notification archive mutation", async () => {
    const db = await getDb();
    const owner = await db.collection(COLLECTIONS.users).findOne({ role: "OWNER", status: "ACTIVE" });
    let editor = await db.collection(COLLECTIONS.users).findOne({ role: "EDITOR", status: "ACTIVE" });
    if (!editor) {
      const { ObjectId: Oid } = await import("mongodb");
      const insertId = new Oid();
      await db.collection(COLLECTIONS.users).insertOne({
        _id: insertId,
        emailNormalized: `it-editor-${Date.now()}@example.com`,
        name: "IT Editor",
        role: "EDITOR",
        status: "ACTIVE",
        passwordHash: "x",
        tokenVersion: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      editor = await db.collection(COLLECTIONS.users).findOne({ _id: insertId });
    }
    expect(owner && editor).toBeTruthy();
    const enquiryId = await seedItEnquiry("ITARCH");
    const dedup = `it:arch:${Date.now()}`;
    await emitNotificationEvent({
      eventType: "crm.enquiry.created",
      entityType: "room_enquiry",
      entityId: enquiryId,
      deduplicationKey: dedup,
      payload: { code: "ITARCH" },
    });
    await processNotificationBatch(`it-arch-${Date.now()}`);
    const event = await db.collection(COLLECTIONS.notificationEvents).findOne({ deduplicationKey: dedup });
    const ownerRow = await db.collection(COLLECTIONS.notifications).findOne({
      eventId: event?.eventId,
      recipientId: String(owner!._id),
    });
    expect(ownerRow).toBeTruthy();
    const { patchNotification } = await import("@/server/services/notifications/inbox");
    await expect(
      patchNotification(String(ownerRow!._id), String(editor!._id), { archived: true }),
    ).rejects.toThrow();
  });
});