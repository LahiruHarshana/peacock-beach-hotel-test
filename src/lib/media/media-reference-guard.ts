import "server-only";
import type { ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";

/**
 * Ensures registered media assets are not archived and bumps optimistic version on reference writes
 * so concurrent archive operations fail closed when a reference claim wins the race.
 */
export async function assertRegisteredMediaActiveForReference(
  publicIds: Iterable<string | null | undefined>,
  options?: { session?: ClientSession },
) {
  const ids = [...new Set([...publicIds].filter((id): id is string => Boolean(id?.trim())))];
  if (!ids.length) return;
  const db = await getDb();
  const session = options?.session;
  const now = new Date();

  for (const publicId of ids) {
    const existing = await db
      .collection(COLLECTIONS.mediaAssets)
      .findOne({ publicId }, { session, projection: { archiveStatus: 1, version: 1, isProtected: 1 } });
    if (!existing) continue;

    if (existing.archiveStatus === "ARCHIVED") {
      throw new DomainError(
        "CONFLICT",
        `Cannot attach archived media (${publicId}). Restore it first.`,
        409,
      );
    }

    const filter =
      typeof existing.version === "number"
        ? { publicId, version: existing.version, archiveStatus: { $ne: "ARCHIVED" as const } }
        : { publicId, version: { $exists: false }, archiveStatus: { $ne: "ARCHIVED" as const } };

    const touched = await db.collection(COLLECTIONS.mediaAssets).updateOne(
      filter,
      { $set: { updatedAt: now, lastReferencedAt: now }, $inc: { version: 1 } },
      { session },
    );

    if (touched.matchedCount === 0) {
      throw new DomainError(
        "CONFLICT",
        `Media reference conflict for ${publicId}. Retry after refresh.`,
        409,
      );
    }
  }
}