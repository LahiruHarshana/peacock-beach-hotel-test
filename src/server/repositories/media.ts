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
  isExistingWebsiteAsset: 1,
  isProtected: 1,
  checksum: 1,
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
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.publicId = { $regex: pattern, $options: "i" };
  }
  if (query.resourceType && query.resourceType !== "ALL") filter.resourceType = query.resourceType;
  const createdRange: { $gte?: Date; $lte?: Date } = {};
  if (query.from?.trim()) createdRange.$gte = new Date(`${query.from.trim()}T00:00:00.000Z`);
  if (query.to?.trim()) createdRange.$lte = new Date(`${query.to.trim()}T23:59:59.999Z`);
  if (createdRange.$gte || createdRange.$lte) filter.createdAt = createdRange;
  const raw = await db
    .collection(COLLECTIONS.mediaAssets)
    .find(filter)
    .project(mediaProjection)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const items = raw.filter((asset) => canDisplayPublicId(String(asset.publicId)));
  const total = await db.collection(COLLECTIONS.mediaAssets).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}
