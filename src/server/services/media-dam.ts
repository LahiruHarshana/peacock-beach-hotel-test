import "server-only";
import { ObjectId, type Filter } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { buildWebsiteMediaSlotMappings } from "@/lib/media/existing-website-media-registry";
import { DomainError } from "@/lib/errors/api";
import { inspectMediaUsageInTransaction } from "@/server/services/media-usage";
import { listMediaCollections } from "@/server/repositories/media-collections";
import type { MediaAssetDoc } from "@/server/repositories/media-types";
import { recordMediaActivity } from "@/server/repositories/media-activities";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { runDiningTransaction } from "@/lib/dining/dining-transaction";

export async function getMediaOverviewMetrics() {
  const db = await getDb();
  const [total, images, videos, protectedCount, archived, missingChecksum] = await Promise.all([
    db.collection(COLLECTIONS.mediaAssets).countDocuments({}),
    db.collection(COLLECTIONS.mediaAssets).countDocuments({ resourceType: "image" }),
    db.collection(COLLECTIONS.mediaAssets).countDocuments({ resourceType: "video" }),
    db.collection(COLLECTIONS.mediaAssets).countDocuments({ $or: [{ isProtected: true }, { isExistingWebsiteAsset: true }] }),
    db.collection(COLLECTIONS.mediaAssets).countDocuments({ archiveStatus: "ARCHIVED" }),
    db.collection(COLLECTIONS.mediaAssets).countDocuments({ checksum: { $exists: false } }),
  ]);

  const registeredBytes = await db
    .collection(COLLECTIONS.mediaAssets)
    .aggregate<{ total: number }>([{ $group: { _id: null, total: { $sum: { $ifNull: ["$bytes", 0] } } } }])
    .toArray();

  const slotMappings = buildWebsiteMediaSlotMappings().length;
  const dbSlots = await db.collection(COLLECTIONS.websiteMediaSlotMappings).countDocuments({});
  const collections = await listMediaCollections();

  const checksumGroups = await db
    .collection<MediaAssetDoc>(COLLECTIONS.mediaAssets)
    .aggregate<{ _id: string; count: number }>([
      { $match: { checksum: { $type: "string", $ne: "" } } },
      { $group: { _id: "$checksum", count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const recent = await db
    .collection(COLLECTIONS.mediaAssets)
    .find({})
    .project({ publicId: 1, secureUrl: 1, createdAt: 1, isProtected: 1 })
    .sort({ createdAt: -1 })
    .limit(8)
    .toArray();

  return {
    totals: {
      assets: total,
      images,
      videos,
      protectedOriginals: protectedCount,
      archived,
      missingChecksum,
      registeredBytes: registeredBytes[0]?.total ?? 0,
      duplicateChecksumGroups: checksumGroups.length,
      contentSlotMappings: slotMappings,
      databaseSlotMappings: dbSlots,
      collections: collections.length,
    },
    recentUploads: recent.map((row) => ({
      publicId: row.publicId,
      createdAt: row.createdAt,
      isProtected: Boolean(row.isProtected),
    })),
    notes: [
      "Registered bytes sum MongoDB records only; not total Cloudinary account storage.",
      "Usage counts require per-asset scans; unscanned assets are not marked unused.",
    ],
  };
}

export async function findDuplicateChecksumGroups(limit = 30) {
  const db = await getDb();
  const groups = await db
    .collection<MediaAssetDoc>(COLLECTIONS.mediaAssets)
    .aggregate<{ checksum: string; assets: MediaAssetDoc[] }>([
      { $match: { checksum: { $type: "string", $ne: "" } } },
      { $group: { _id: "$checksum", assets: { $push: "$$ROOT" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $sort: { count: -1 } },
      { $limit: limit },
      { $project: { checksum: "$_id", assets: 1, _id: 0 } },
    ])
    .toArray();
  return groups;
}

export async function runMediaHealthPreflight() {
  const db = await getDb();
  const registry = buildWebsiteMediaSlotMappings();
  const registeredPaths = new Set(
    (await db
      .collection<MediaAssetDoc>(COLLECTIONS.mediaAssets)
      .find({ originalSourcePath: { $exists: true } })
      .project({ originalSourcePath: 1, publicId: 1 })
      .toArray())
      .map((row) => String(row.originalSourcePath)),
  );

  const missingRegistrations = registry.filter((slot) => !registeredPaths.has(slot.publicPath)).length;
  const protectedWithoutFlag = await db.collection(COLLECTIONS.mediaAssets).countDocuments({
    originalSourcePath: { $exists: true },
    isProtected: { $ne: true },
    isExistingWebsiteAsset: { $ne: true },
  });

  const checkedAt = new Date();
  const inserted = await db.collection(COLLECTIONS.mediaHealthChecks).insertOne({
    checkedAt,
    missingRegistrations,
    protectedWithoutFlag,
    registrySlots: registry.length,
  });

  if (missingRegistrations > 0 || protectedWithoutFlag > 0) {
    const parts: string[] = [];
    if (missingRegistrations > 0) parts.push(`${missingRegistrations} slot(s) missing DAM registration`);
    if (protectedWithoutFlag > 0) parts.push(`${protectedWithoutFlag} original asset(s) without protection flags`);
    const { emitNotificationEvent } = await import("@/server/services/notifications/emit");
    const { scheduleNotificationProcessing } = await import("@/server/services/notifications/schedule");
    await emitNotificationEvent({
      eventType: "media.health.issue",
      entityType: "media_health",
      entityId: String(inserted.insertedId),
      deduplicationKey: `media:health:${missingRegistrations}:${protectedWithoutFlag}:${registry.length}`,
      payload: { issue: parts.join("; ") },
    });
    scheduleNotificationProcessing();
  }

  return {
    checkedAt: checkedAt.toISOString(),
    registrySlots: registry.length,
    missingRegistrations,
    protectedWithoutFlag,
    notes: ["Read-only preflight; does not modify assets or public paths."],
  };
}

export async function archiveMediaAsset(input: {
  id: string;
  version: number;
  actorId: string;
  requestId?: string;
}) {
  return runDiningTransaction(async ({ session }) => {
    const db = await getDb();
    const baseFilter = ObjectId.isValid(input.id)
      ? { _id: new ObjectId(input.id) }
      : { publicId: input.id };
    const asset = await db.collection<MediaAssetDoc>(COLLECTIONS.mediaAssets).findOne(baseFilter, { session });
    if (!asset) throw new DomainError("NOT_FOUND", "Media asset not found.", 404);
    const currentVersion = typeof asset.version === "number" ? asset.version : 1;
    if (input.version !== currentVersion) {
      throw new DomainError("CONFLICT", "Asset was updated elsewhere.", 409);
    }
    const filter: Filter<MediaAssetDoc> = {
      ...baseFilter,
      archiveStatus: "ACTIVE",
      ...(typeof asset.version === "number"
        ? { version: asset.version }
        : { version: { $exists: false } }),
    };
    if (asset.isProtected || asset.isExistingWebsiteAsset) {
      throw new DomainError("FORBIDDEN", "Protected original website assets cannot be archived.", 403);
    }
    const usage = await inspectMediaUsageInTransaction(asset.publicId, session);
    if (!usage.scanComplete) {
      throw new DomainError("CONFLICT", "Reference scan incomplete; archive blocked.", 409);
    }
    if (usage.referenceCount > 0) {
      throw new DomainError("CONFLICT", `Asset still referenced in ${usage.referenceCount} location(s).`, 409);
    }
    const now = new Date();
    const updated = await db.collection<MediaAssetDoc>(COLLECTIONS.mediaAssets).findOneAndUpdate(
      filter,
      {
        $set: { archiveStatus: "ARCHIVED", updatedAt: now, updatedBy: input.actorId },
        $inc: { version: 1 },
      },
      { returnDocument: "after", session },
    );
    if (!updated) throw new DomainError("CONFLICT", "Asset was updated elsewhere.", 409);
    await recordMediaActivity(
      {
        assetId: String(updated._id ?? updated.publicId),
        publicId: updated.publicId,
        action: "media.archive",
        actorId: input.actorId,
        previousState: "ACTIVE",
        newState: "ARCHIVED",
      },
      session,
    );
    if (input.requestId) {
      await writeAuditLog(
        {
          actorId: input.actorId,
          action: "media.archive",
          targetType: "media",
          targetId: updated.publicId,
          requestId: input.requestId,
          summary: updated.publicId,
        },
        { session },
      );
    }
    return updated;
  });
}

export async function restoreMediaAsset(input: {
  id: string;
  version: number;
  actorId: string;
  requestId?: string;
}) {
  const db = await getDb();
  const baseFilter = ObjectId.isValid(input.id)
    ? { _id: new ObjectId(input.id) }
    : { publicId: input.id };
  const asset = await db.collection<MediaAssetDoc>(COLLECTIONS.mediaAssets).findOne(baseFilter);
  if (!asset || asset.archiveStatus !== "ARCHIVED") {
    throw new DomainError("CONFLICT", "Asset not archived or version mismatch.", 409);
  }
  const currentVersion = typeof asset.version === "number" ? asset.version : 1;
  if (input.version !== currentVersion) {
    throw new DomainError("CONFLICT", "Asset was updated elsewhere.", 409);
  }
  const filter: Filter<MediaAssetDoc> = {
    ...baseFilter,
    archiveStatus: "ARCHIVED",
    ...(typeof asset.version === "number"
      ? { version: asset.version }
      : { version: { $exists: false } }),
  };
  const now = new Date();
  const updated = await db.collection<MediaAssetDoc>(COLLECTIONS.mediaAssets).findOneAndUpdate(
    filter,
    {
      $set: { archiveStatus: "ACTIVE", updatedAt: now, updatedBy: input.actorId },
      $inc: { version: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Asset not archived or version mismatch.", 409);
  await recordMediaActivity({
    assetId: String(updated._id ?? updated.publicId),
    publicId: updated.publicId,
    action: "media.restore",
    actorId: input.actorId,
    previousState: "ARCHIVED",
    newState: "ACTIVE",
  });
  return updated;
}