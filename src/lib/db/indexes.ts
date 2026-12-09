import type { Collection, Db } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";

export async function ensureDatabaseIndexes(db: Db) {
  await db.collection(COLLECTIONS.users).createIndex({ emailNormalized: 1 }, { unique: true });
  await db.collection(COLLECTIONS.rooms).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.rooms).createIndex({ status: 1, sortOrder: 1 });
  await db.collection(COLLECTIONS.events).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.events).createIndex({ status: 1, startAt: 1 });
  await db.collection(COLLECTIONS.reviews).createIndex({ moderationStatus: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex(
    { publicId: 1, resourceType: 1 },
    { unique: true },
  );
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ originalSourcePath: 1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ isExistingWebsiteAsset: 1, isProtected: 1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ archiveStatus: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ checksum: 1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ collectionIds: 1 });
  await db.collection(COLLECTIONS.mediaAssets).createIndex({ tags: 1 });
  await db.collection(COLLECTIONS.mediaCollections).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.mediaActivities).createIndex({ publicId: 1, at: -1 });
  await db.collection(COLLECTIONS.mediaHealthChecks).createIndex({ checkedAt: -1 });
  await db.collection(COLLECTIONS.websiteMediaSlotMappings).createIndex({ slotKey: 1 }, { unique: true });
  await db.collection(COLLECTIONS.websiteMediaSlotMappings).createIndex({ publicPath: 1 });
  await db.collection(COLLECTIONS.websiteMediaSlotMappings).createIndex({ mediaAssetPublicId: 1 });
  await db.collection(COLLECTIONS.websiteContentDrafts).createIndex({ entityKey: 1, status: 1 });
  await db.collection(COLLECTIONS.websiteContentDrafts).createIndex({ updatedAt: -1 });
  await db.collection(COLLECTIONS.websiteContentRevisions).createIndex({ entityKey: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.auditLogs).createIndex({ at: -1 });
  await db.collection(COLLECTIONS.auditLogs).createIndex({ actorId: 1, at: -1 });
  await db.collection(COLLECTIONS.rateLimits).createIndex({ bucket: 1 }, { unique: true });
  await db.collection(COLLECTIONS.rateLimits).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection(COLLECTIONS.diningTables).createIndex({ active: 1, sortOrder: 1 });
  await db.collection(COLLECTIONS.tableReservations).createIndex({ code: 1 }, { unique: true });
  await db.collection(COLLECTIONS.tableReservations).createIndex({ date: 1, tableId: 1, status: 1, startMinutes: 1 });
  await db.collection(COLLECTIONS.menuItems).createIndex({ published: 1, sortOrder: 1 });
  await db.collection(COLLECTIONS.menuItems).createIndex({ published: 1, category: 1, sortOrder: 1 });
  await db.collection(COLLECTIONS.diningOrders).createIndex({ code: 1 }, { unique: true });
  await db.collection(COLLECTIONS.diningOrders).createIndex({ reservationCode: 1 });
  await db.collection(COLLECTIONS.diningOrders).createIndex({ status: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.diningOrders).createIndex({ tableSessionId: 1, status: 1 });
  await db.collection(COLLECTIONS.diningOrders).createIndex({ staffIdempotencyKey: 1 }, { unique: true, sparse: true });
  await db.collection(COLLECTIONS.diningTableSessions).createIndex(
    { tableId: 1, status: 1 },
    { unique: true, partialFilterExpression: { status: "ACTIVE" } },
  );
  await db.collection(COLLECTIONS.diningTableSessions).createIndex({ openedAt: -1 });
  await db.collection(COLLECTIONS.diningWaitlist).createIndex({ status: 1, arrivedAt: 1 });
  await db.collection(COLLECTIONS.diningReservationActivities).createIndex({ entityType: 1, entityId: 1, at: -1 });
  await db.collection(COLLECTIONS.diningOrderActivities).createIndex({ entityType: 1, entityId: 1, at: -1 });
  await db.collection(COLLECTIONS.diningTableAllocations).createIndex({ reservationId: 1, status: 1 });
  await db.collection(COLLECTIONS.diningTableAllocations).createIndex({
    tableId: 1,
    date: 1,
    status: 1,
    startMinutes: 1,
    endMinutes: 1,
  });
  await db.collection(COLLECTIONS.diningTableDayLocks).createIndex({ tableId: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.diningTableDayLocks).createIndex({ tableId: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ code: 1 }, { unique: true });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ createdAt: -1 });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ "crm.status": 1, createdAt: -1 });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ "crm.assignedStaffId": 1, "crm.status": 1 });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ "crm.priority": 1, "crm.status": 1 });
  await db.collection(COLLECTIONS.roomEnquiries).createIndex({ "crm.nextFollowUpAt": 1, "crm.status": 1 });
  await db.collection(COLLECTIONS.enquiryNotes).createIndex({ enquiryId: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.enquiryActivities).createIndex({ enquiryId: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.enquiryFollowUps).createIndex({ enquiryId: 1, dueAt: 1 });
  await db.collection(COLLECTIONS.enquiryFollowUps).createIndex({ status: 1, dueAt: 1 });
  await db.collection(COLLECTIONS.staffDepartments).createIndex({ slug: 1 }, { unique: true });
  await db.collection(COLLECTIONS.staffDepartments).createIndex({ active: 1, name: 1 });
  await db.collection(COLLECTIONS.users).createIndex({ role: 1, status: 1 });
  await db.collection(COLLECTIONS.users).createIndex({ departmentId: 1 });
  await db.collection(COLLECTIONS.users).createIndex({ employeeCode: 1 }, { unique: true, sparse: true });
  await db.collection(COLLECTIONS.staffSessions).createIndex({ userId: 1, status: 1, lastActivityAt: -1 });
  await db.collection(COLLECTIONS.staffSessions).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection(COLLECTIONS.staffSecurityEvents).createIndex({ at: -1 });
  await db.collection(COLLECTIONS.staffSecurityEvents).createIndex({ targetUserId: 1, at: -1 });
  await db.collection(COLLECTIONS.staffSecurityEvents).createIndex({ eventType: 1, at: -1 });
  await db.collection(COLLECTIONS.staffPasswordResetTokens).createIndex({ tokenHash: 1 }, { unique: true });
  await db.collection(COLLECTIONS.staffPasswordResetTokens).createIndex({ userId: 1, expiresAt: -1 });
  await db.collection(COLLECTIONS.staffPasswordResetTokens).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection(COLLECTIONS.staffMfaCredentials).createIndex({ userId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.staffMfaLoginChallenges).createIndex({ userId: 1, expiresAt: 1 });
  await db.collection(COLLECTIONS.staffAccessRequests).createIndex({ requesterId: 1, status: 1 });
  await db.collection(COLLECTIONS.staffAccessRequests).createIndex({ status: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.staffStepUpProofs).createIndex({ userId: 1, scope: 1 }, { unique: true });
  await db.collection(COLLECTIONS.staffStepUpProofs).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection(COLLECTIONS.notificationEvents).createIndex({ deduplicationKey: 1 }, { unique: true });
  await db.collection(COLLECTIONS.notificationEvents).createIndex({ processingStatus: 1, nextAttemptAt: 1, createdAt: 1 });
  await db.collection(COLLECTIONS.notificationEvents).createIndex({ claimedUntil: 1 });
  await db.collection(COLLECTIONS.notificationEvents).createIndex({ eventId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.notifications).createIndex({ recipientId: 1, createdAt: -1 });
  await db.collection(COLLECTIONS.notifications).createIndex({ recipientId: 1, readAt: 1, archivedAt: 1 });
  await db.collection(COLLECTIONS.notifications).createIndex({ eventId: 1, recipientId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.notificationPreferences).createIndex({ userId: 1 }, { unique: true });
  await db.collection(COLLECTIONS.notificationRules).createIndex({ eventType: 1 }, { unique: true });
  await db.collection(COLLECTIONS.notificationDeliveryAttempts).createIndex({ eventId: 1, recipientId: 1, channel: 1 });
  await db.collection(COLLECTIONS.notificationDeliveryAttempts).createIndex({ status: 1, nextRetryAt: 1 });
  await db.collection(COLLECTIONS.notificationProcessorState).createIndex({ key: 1 }, { unique: true });
}

export async function applySharedRateLimit(
  collection: Collection,
  scope: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
) {
  const bucket = `${scope}:${Math.floor(now / windowMs)}`;
  const expiresAt = new Date(now + windowMs * 2);
  const update = async (upsert: boolean) =>
    collection.findOneAndUpdate(
      { bucket },
      { $inc: { count: 1 }, ...(upsert ? { $setOnInsert: { expiresAt, scope, bucket } } : {}) },
      { upsert, returnDocument: "after" },
    );

  let doc: { count?: number } | null;
  try {
    doc = (await update(true)) as { count?: number } | null;
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? error.code : undefined;
    if (code !== 11000) throw error;
    doc = (await update(false)) as { count?: number } | null;
  }
  const count = typeof doc?.count === "number" ? doc.count : 0;
  if (count <= 0) {
    throw new Error("Rate limit write did not return a counter.");
  }
  return { allowed: count <= limit, count, retryAt: expiresAt };
}
