import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createRoomEnquiry } from "@/server/repositories/room-enquiries";
import { changeEnquiryStatus, addEnquiryNote } from "@/server/services/enquiry-crm";
import { EnquiryVersionConflictError } from "@/server/repositories/room-enquiries";
import { listEnquiryActivities } from "@/server/repositories/enquiry-activities";
import { recomputeEnquiryNextFollowUpAt } from "@/lib/enquiries/follow-up-sync";
import { setEnquiryStatus } from "@/server/repositories/room-enquiries";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";
const FIXTURE = `it-crm-${Date.now()}`;

describe.skipIf(!runIntegration)("enquiry CRM integration", () => {
  let client: MongoClient;
  let enquiryId: string;
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    const doc = await createRoomEnquiry({
      guestName: `${FIXTURE} Guest`,
      phone: "+94770000001",
      locale: "en",
      checkIn: "2026-06-01",
      checkOut: "2026-06-04",
      guests: 2,
      channel: "whatsapp",
      roomTitle: "Integration suite",
    });
    enquiryId = String(doc._id);
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.enquiryActivities).deleteMany({ enquiryId });
    await db.collection(COLLECTIONS.enquiryNotes).deleteMany({ enquiryId });
    await db.collection(COLLECTIONS.enquiryFollowUps).deleteMany({ enquiryId });
    await db.collection(COLLECTIONS.roomEnquiries).deleteMany({ code: { $regex: new RegExp(`^RQ`) }, guestName: { $regex: FIXTURE } });
    await client.close();
  });

  it("initializes CRM metadata on new enquiries", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const row = await db.collection(COLLECTIONS.roomEnquiries).findOne({ _id: new ObjectId(enquiryId) });
    expect(row?.crm?.status).toBe("NEW");
    expect(row?.crm?.version).toBe(1);
  });

  it("rejects stale version at repository layer", async () => {
    const fresh = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.roomEnquiries).findOne({ _id: new ObjectId(enquiryId) });
    const version = (fresh?.crm as { version?: number })?.version ?? 1;
    await setEnquiryStatus(enquiryId, version, "CONTACTED");
    await expect(setEnquiryStatus(enquiryId, version, "IN_DISCUSSION")).rejects.toBeInstanceOf(EnquiryVersionConflictError);
  });

  it("commits status change and activity atomically", async () => {
    const row = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.roomEnquiries).findOne({ _id: new ObjectId(enquiryId) });
    const version = (row?.crm as { version?: number })?.version ?? 1;
    const updated = await changeEnquiryStatus({
      enquiryId,
      actorId,
      requestId: "it-req",
      version,
      status: "CONTACTED",
    });
    expect(updated.crm?.status).toBe("CONTACTED");
    expect(updated.crm?.version).toBe(version + 1);
    const activities = await listEnquiryActivities(enquiryId);
    expect(activities.some((a) => a.action === "enquiry.status" && a.newStatus === "CONTACTED")).toBe(true);
  });

  it("creates notes with matching activity records", async () => {
    await addEnquiryNote({ enquiryId, actorId, requestId: "it-req", content: `${FIXTURE} note` });
    const activities = await listEnquiryActivities(enquiryId);
    expect(activities.some((a) => a.action === "enquiry.note")).toBe(true);
  });

  it("recomputes next follow-up from pending rows", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const dueSoon = new Date(Date.now() + 3600_000);
    const dueLater = new Date(Date.now() + 7200_000);
    await db.collection(COLLECTIONS.enquiryFollowUps).insertMany([
      {
        _id: new ObjectId(),
        enquiryId,
        assignedStaffId: actorId,
        createdBy: actorId,
        title: "Soon",
        description: "",
        dueAt: dueSoon,
        status: "PENDING",
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        completedBy: null,
      },
      {
        _id: new ObjectId(),
        enquiryId,
        assignedStaffId: actorId,
        createdBy: actorId,
        title: "Later",
        description: "",
        dueAt: dueLater,
        status: "PENDING",
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
        completedBy: null,
      },
    ]);
    const next = await recomputeEnquiryNextFollowUpAt(enquiryId);
    expect(next?.getTime()).toBe(dueSoon.getTime());
    try {
      const row = await db.collection(COLLECTIONS.roomEnquiries).findOne({ _id: new ObjectId(enquiryId) });
      const version = (row?.crm as { version?: number })?.version ?? 2;
      await changeEnquiryStatus({
        enquiryId,
        actorId,
        requestId: "it-req",
        version,
        status: "LOST",
        closureReason: "Integration test closure",
      });
    } catch (error) {
      throw error;
    }
    const cleared = await recomputeEnquiryNextFollowUpAt(enquiryId);
    expect(cleared).toBeNull();
  });
});