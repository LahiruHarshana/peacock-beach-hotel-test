import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { MediaCollectionDoc } from "@/server/repositories/media-types";

export const SYSTEM_MEDIA_COLLECTIONS: Array<Pick<MediaCollectionDoc, "slug" | "name" | "description" | "protected">> = [
  { slug: "website-originals", name: "Website Originals", description: "Approved public-site originals", protected: true },
  { slug: "hotel-property", name: "Hotel & Property", description: "Property photography" },
  { slug: "rooms", name: "Rooms & Accommodation" },
  { slug: "restaurant", name: "Restaurant" },
  { slug: "food-beverages", name: "Food & Beverages" },
  { slug: "events", name: "Events" },
  { slug: "beach-lifestyle", name: "Beach & Lifestyle" },
  { slug: "brand", name: "Brand Assets" },
  { slug: "archival-masters", name: "Archival Masters", protected: true },
  { slug: "unassigned", name: "Unassigned Media" },
  { slug: "archived", name: "Archived Media", protected: true },
];

export async function ensureSystemMediaCollections() {
  const db = await getDb();
  const now = new Date();
  for (const [index, row] of SYSTEM_MEDIA_COLLECTIONS.entries()) {
    await db.collection<MediaCollectionDoc>(COLLECTIONS.mediaCollections).updateOne(
      { slug: row.slug },
      {
        $setOnInsert: {
          _id: new ObjectId(),
          slug: row.slug,
          name: row.name,
          description: row.description,
          system: true,
          protected: row.protected ?? false,
          sortOrder: index,
          createdAt: now,
          updatedAt: now,
          version: 1,
        },
      },
      { upsert: true },
    );
  }
}

export async function listMediaCollections() {
  await ensureSystemMediaCollections();
  const db = await getDb();
  return db
    .collection<MediaCollectionDoc>(COLLECTIONS.mediaCollections)
    .find({})
    .sort({ sortOrder: 1, name: 1 })
    .toArray();
}

export async function getMediaCollectionById(id: string) {
  if (!ObjectId.isValid(id)) throw new DomainError("VALIDATION_ERROR", "Invalid collection id.", 400);
  const db = await getDb();
  return db.collection<MediaCollectionDoc>(COLLECTIONS.mediaCollections).findOne({ _id: new ObjectId(id) });
}

function slugify(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!slug) throw new DomainError("VALIDATION_ERROR", "Collection name is required.", 400);
  return slug.slice(0, 64);
}

export async function createMediaCollection(input: { name: string; description?: string; actorId: string }) {
  const db = await getDb();
  const slug = slugify(input.name);
  const exists = await db.collection(COLLECTIONS.mediaCollections).findOne({ slug });
  if (exists) throw new DomainError("CONFLICT", "Collection slug already exists.", 409);
  const now = new Date();
  const doc: MediaCollectionDoc = {
    _id: new ObjectId(),
    slug,
    name: input.name.trim(),
    description: input.description?.trim(),
    system: false,
    protected: false,
    sortOrder: 900,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
  await db.collection(COLLECTIONS.mediaCollections).insertOne(doc);
  return doc;
}

export async function updateMediaCollection(input: {
  id: string;
  version: number;
  name?: string;
  description?: string;
  actorId: string;
}) {
  const db = await getDb();
  const existing = await getMediaCollectionById(input.id);
  if (!existing) throw new DomainError("NOT_FOUND", "Collection not found.", 404);
  if (existing.protected) throw new DomainError("FORBIDDEN", "Protected system collection.", 403);
  const filter = { _id: existing._id, version: input.version };
  const set: Partial<MediaCollectionDoc> = { updatedAt: new Date() };
  if (input.name) set.name = input.name.trim();
  if (input.description !== undefined) set.description = input.description.trim();
  const updated = await db.collection<MediaCollectionDoc>(COLLECTIONS.mediaCollections).findOneAndUpdate(
    filter,
    { $set: set, $inc: { version: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Collection was updated elsewhere.", 409);
  return updated;
}

export async function deleteMediaCollection(input: { id: string; version: number }) {
  const db = await getDb();
  const existing = await getMediaCollectionById(input.id);
  if (!existing) throw new DomainError("NOT_FOUND", "Collection not found.", 404);
  if (existing.protected || existing.system) {
    throw new DomainError("FORBIDDEN", "System collections cannot be removed.", 403);
  }
  const removed = await db.collection(COLLECTIONS.mediaCollections).deleteOne({
    _id: existing._id,
    version: input.version,
    protected: { $ne: true },
  });
  if (!removed.deletedCount) throw new DomainError("CONFLICT", "Collection was updated elsewhere.", 409);
  const id = String(existing._id);
  await db.collection(COLLECTIONS.mediaAssets).updateMany(
    { collectionIds: id },
    { $pull: { collectionIds: id } } as never,
  );
}

export async function countAssetsInCollection(collectionId: string) {
  const db = await getDb();
  return db.collection(COLLECTIONS.mediaAssets).countDocuments({ collectionIds: collectionId });
}