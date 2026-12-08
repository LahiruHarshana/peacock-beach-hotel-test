import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { MediaAssetDoc } from "@/server/repositories/media-types";
import { getMediaAssetByKey } from "@/server/repositories/media";
import { recordMediaActivity } from "@/server/repositories/media-activities";
import { archiveMediaAsset, restoreMediaAsset } from "@/server/services/media-dam";

export type MediaBulkAction =
  | { action: "add_tags"; assetIds: string[]; tags: string[] }
  | { action: "remove_tags"; assetIds: string[]; tags: string[] }
  | { action: "assign_collection"; assetIds: string[]; collectionId: string }
  | { action: "remove_collection"; assetIds: string[]; collectionId: string }
  | { action: "archive"; items: Array<{ id: string; version: number }> }
  | { action: "restore"; items: Array<{ id: string; version: number }> };

const MAX_BATCH = 50;

export async function runMediaBulkAction(input: MediaBulkAction & { actorId: string; requestId?: string }) {
  if (input.action === "archive" || input.action === "restore") {
    if (input.items.length > MAX_BATCH) {
      throw new DomainError("VALIDATION_ERROR", `Bulk actions limited to ${MAX_BATCH} assets.`, 400);
    }
    const results: Array<{ id: string; ok: boolean; message?: string }> = [];
    for (const item of input.items) {
      try {
        if (input.action === "archive") {
          await archiveMediaAsset({ id: item.id, version: item.version, actorId: input.actorId, requestId: input.requestId });
        } else {
          await restoreMediaAsset({ id: item.id, version: item.version, actorId: input.actorId, requestId: input.requestId });
        }
        results.push({ id: item.id, ok: true });
      } catch (error) {
        results.push({
          id: item.id,
          ok: false,
          message: error instanceof DomainError ? error.message : "Bulk action failed.",
        });
      }
    }
    return { results, successCount: results.filter((r) => r.ok).length, failureCount: results.filter((r) => !r.ok).length };
  }

  if (!("assetIds" in input)) {
    throw new DomainError("VALIDATION_ERROR", "Unknown bulk action.", 400);
  }
  if (input.assetIds.length > MAX_BATCH) {
    throw new DomainError("VALIDATION_ERROR", `Bulk actions limited to ${MAX_BATCH} assets.`, 400);
  }
  const results: Array<{ id: string; ok: boolean; message?: string }> = [];
  for (const id of input.assetIds) {
    try {
      const asset = await getMediaAssetByKey(id);
      if (asset.isProtected && input.action !== "add_tags" && input.action !== "remove_tags") {
        results.push({ id, ok: false, message: "Protected asset blocked." });
        continue;
      }
      await applySingleBulkAction(asset as MediaAssetDoc, input);
      results.push({ id, ok: true });
    } catch (error) {
      results.push({
        id,
        ok: false,
        message: error instanceof DomainError ? error.message : "Bulk action failed.",
      });
    }
  }
  return { results, successCount: results.filter((r) => r.ok).length, failureCount: results.filter((r) => !r.ok).length };
}

async function applySingleBulkAction(asset: MediaAssetDoc, input: MediaBulkAction & { actorId: string }) {
  const db = await getDb();
  const key = asset._id ? { _id: new ObjectId(String(asset._id)) } : { publicId: asset.publicId };
  const now = new Date();

  switch (input.action) {
    case "add_tags": {
      const tags = new Set([...(asset.tags ?? []), ...input.tags]);
      await db.collection(COLLECTIONS.mediaAssets).updateOne(key, {
        $set: { tags: [...tags], updatedAt: now, updatedBy: input.actorId },
        $inc: { version: 1 },
      });
      await recordMediaActivity({
        assetId: String(asset._id ?? asset.publicId),
        publicId: asset.publicId,
        action: "media.tags",
        actorId: input.actorId,
      });
      return;
    }
    case "remove_tags": {
      const remove = new Set(input.tags);
      const tags = (asset.tags ?? []).filter((tag) => !remove.has(tag));
      await db.collection(COLLECTIONS.mediaAssets).updateOne(key, {
        $set: { tags, updatedAt: now, updatedBy: input.actorId },
        $inc: { version: 1 },
      });
      return;
    }
    case "assign_collection": {
      const ids = new Set([...(asset.collectionIds ?? []), input.collectionId]);
      await db.collection(COLLECTIONS.mediaAssets).updateOne(key, {
        $set: { collectionIds: [...ids], updatedAt: now, updatedBy: input.actorId },
        $inc: { version: 1 },
      });
      await recordMediaActivity({
        assetId: String(asset._id ?? asset.publicId),
        publicId: asset.publicId,
        action: "media.collection.assign",
        actorId: input.actorId,
        newState: input.collectionId,
      });
      return;
    }
    case "remove_collection": {
      const ids = (asset.collectionIds ?? []).filter((c) => c !== input.collectionId);
      await db.collection(COLLECTIONS.mediaAssets).updateOne(key, {
        $set: { collectionIds: ids, updatedAt: now, updatedBy: input.actorId },
        $inc: { version: 1 },
      });
      return;
    }
    default:
      throw new DomainError("VALIDATION_ERROR", "Unknown bulk action.", 400);
  }
}