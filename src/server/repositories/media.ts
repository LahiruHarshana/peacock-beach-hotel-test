import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { canDisplayPublicId } from "@/lib/media/policy";

export async function listVerifiedPublicIds(): Promise<Set<string>> {
  const db = await getDb();
  const docs = await db
    .collection(COLLECTIONS.mediaAssets)
    .find({}, { projection: { publicId: 1 } })
    .limit(500)
    .toArray();
  return new Set(docs.map((doc) => String(doc.publicId)).filter((publicId) => canDisplayPublicId(publicId)));
}

export type MediaListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  resourceType?: "image" | "video" | "ALL";
  from?: string;
  to?: string;
  protection?: "ALL" | "PROTECTED" | "UNPROTECTED";
  archiveStatus?: "ALL" | "ACTIVE" | "ARCHIVED";
  collectionId?: string;
  tag?: string;
  sort?: "createdAt" | "bytes" | "publicId";
  dir?: "asc" | "desc";
};

const mediaProjection = {
  publicId: 1,
  secureUrl: 1,
  format: 1,
  bytes: 1,
  width: 1,
  height: 1,
  usage: 1,
  createdAt: 1,
  resourceType: 1,
  originalSourcePath: 1,
  originalFileName: 1,
  displayName: 1,
  tags: 1,
  collectionIds: 1,
  isExistingWebsiteAsset: 1,
  isProtected: 1,
  archiveStatus: 1,
  checksum: 1,
  version: 1,
  altText: 1,
  description: 1,
} as const;

export async function listMediaAssets(limit = 50) {
  const { items } = await listMediaAssetsQuery({ page: 1, pageSize: limit });
  return items;
}

export async function listMediaAssetsQuery(query: MediaListQuery = {}) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 50, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  const and: Record<string, unknown>[] = [];
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    and.push({
      $or: [
        { publicId: { $regex: pattern, $options: "i" } },
        { displayName: { $regex: pattern, $options: "i" } },
        { originalFileName: { $regex: pattern, $options: "i" } },
        { tags: pattern },
      ],
    });
  }
  if (query.protection === "PROTECTED") and.push({ $or: [{ isProtected: true }, { isExistingWebsiteAsset: true }] });
  if (query.protection === "UNPROTECTED") {
    and.push({ isProtected: { $ne: true }, isExistingWebsiteAsset: { $ne: true } });
  }
  if (query.archiveStatus === "ARCHIVED") filter.archiveStatus = "ARCHIVED";
  else if (query.archiveStatus === "ACTIVE") {
    and.push({ $or: [{ archiveStatus: "ACTIVE" }, { archiveStatus: { $exists: false } }] });
  } else if (query.archiveStatus !== "ALL") {
    and.push({ $or: [{ archiveStatus: { $ne: "ARCHIVED" } }, { archiveStatus: { $exists: false } }] });
  }
  if (and.length > 0) filter.$and = and;
  if (query.collectionId?.trim()) filter.collectionIds = query.collectionId.trim();
  if (query.tag?.trim()) filter.tags = query.tag.trim();
  if (query.resourceType && query.resourceType !== "ALL") filter.resourceType = query.resourceType;
  const createdRange: { $gte?: Date; $lte?: Date } = {};
  if (query.from?.trim()) createdRange.$gte = new Date(`${query.from.trim()}T00:00:00.000Z`);
  if (query.to?.trim()) createdRange.$lte = new Date(`${query.to.trim()}T23:59:59.999Z`);
  if (createdRange.$gte || createdRange.$lte) filter.createdAt = createdRange;
  const raw = await db
    .collection(COLLECTIONS.mediaAssets)
    .find(filter)
    .project(mediaProjection)
    .sort({
      [query.sort === "bytes" ? "bytes" : query.sort === "publicId" ? "publicId" : "createdAt"]:
        query.dir === "asc" ? 1 : -1,
    })
    .skip(skip)
    .limit(limit)
    .toArray();
  const items = raw.filter((asset) => canDisplayPublicId(String(asset.publicId)));
  const total = await db.collection(COLLECTIONS.mediaAssets).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}

export async function getMediaAssetByKey(id: string) {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const { DomainError } = await import("@/lib/errors/api");
  if (ObjectId.isValid(id)) {
    const byId = await db.collection(COLLECTIONS.mediaAssets).findOne({ _id: new ObjectId(id) });
    if (byId) return byId;
  }
  const doc = await db.collection(COLLECTIONS.mediaAssets).findOne({ publicId: id });
  if (!doc) throw new DomainError("NOT_FOUND", "Media asset not found.", 404);
  return doc;
}

export async function updateMediaMetadata(input: {
  id: string;
  version: number;
  displayName?: string;
  description?: string;
  tags?: string[];
  collectionIds?: string[];
  altText?: { en?: string; ru?: string };
  actorId: string;
}) {
  const db = await getDb();
  const { ObjectId } = await import("mongodb");
  const { DomainError } = await import("@/lib/errors/api");
  const filter = ObjectId.isValid(input.id)
    ? { _id: new ObjectId(input.id), version: input.version }
    : { publicId: input.id, version: input.version };
  const asset = await db.collection(COLLECTIONS.mediaAssets).findOne(filter);
  if (!asset) throw new DomainError("CONFLICT", "Asset was updated elsewhere.", 409);
  if (asset.isProtected || asset.isExistingWebsiteAsset) {
    const allowed = { displayName: input.displayName, description: input.description, tags: input.tags, collectionIds: input.collectionIds, altText: input.altText };
    if (Object.values(allowed).every((v) => v === undefined)) {
      throw new DomainError("FORBIDDEN", "Protected assets allow limited metadata only.", 403);
    }
  }
  const updated = await db.collection(COLLECTIONS.mediaAssets).findOneAndUpdate(
    filter,
    {
      $set: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.tags !== undefined ? { tags: input.tags } : {}),
        ...(input.collectionIds !== undefined ? { collectionIds: input.collectionIds } : {}),
        ...(input.altText !== undefined ? { altText: input.altText } : {}),
        updatedAt: new Date(),
        updatedBy: input.actorId,
      },
      $inc: { version: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Asset was updated elsewhere.", 409);
  return updated;
}
