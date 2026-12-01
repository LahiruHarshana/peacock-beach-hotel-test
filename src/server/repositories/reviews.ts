import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { DomainError } from "@/lib/errors/api";

export type ReviewDoc = {
  _id: ObjectId;
  authorDisplayName: string;
  rating?: number;
  text: string;
  locale: "en" | "ru";
  moderationStatus: "PENDING" | "APPROVED" | "REJECTED";
  consentAcceptedAt: Date;
  createdAt: Date;
  reviewedBy?: string;
  reviewedAt?: Date;
  version: number;
};

export async function listApprovedReviews(limit = 20) {
  const db = await getDb();
  return db
    .collection<ReviewDoc>(COLLECTIONS.reviews)
    .find({ moderationStatus: "APPROVED" })
    .project({
      authorDisplayName: 1,
      rating: 1,
      text: 1,
      locale: 1,
      createdAt: 1,
    })
    .sort({ createdAt: -1 })
    .limit(Math.min(limit, 50))
    .toArray();
}

export async function createPendingReview(
  input: Omit<ReviewDoc, "_id" | "moderationStatus" | "createdAt" | "version">,
) {
  const db = await getDb();
  const doc = {
    ...input,
    moderationStatus: "PENDING" as const,
    createdAt: new Date(),
    version: 1,
  };
  const result = await db.collection(COLLECTIONS.reviews).insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

export type ReviewListQuery = {
  page?: number;
  pageSize?: number;
  status?: "PENDING" | "APPROVED" | "REJECTED" | "ALL";
  q?: string;
  rating?: number;
};

export async function listReviewsForModeration(page = 1, pageSize = 20) {
  return listReviewsForAdmin({ page, pageSize, status: "PENDING" });
}

export async function listReviewsForAdmin(query: ReviewListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 20, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") filter.moderationStatus = query.status;
  if (query.rating) filter.rating = query.rating;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { authorDisplayName: { $regex: pattern, $options: "i" } },
      { text: { $regex: pattern, $options: "i" } },
    ];
  }
  const items = await db
    .collection<ReviewDoc>(COLLECTIONS.reviews)
    .find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .project({
      authorDisplayName: 1,
      text: 1,
      locale: 1,
      rating: 1,
      moderationStatus: 1,
      createdAt: 1,
      version: 1,
    })
    .toArray();
  const total = await db.collection(COLLECTIONS.reviews).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}

export async function moderateReview(
  id: string,
  action: "APPROVE" | "REJECT",
  reviewerId: string,
  version?: number,
) {
  if (!ObjectId.isValid(id)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid review id.", 400);
  }
  const db = await getDb();
  const status = action === "APPROVE" ? "APPROVED" : "REJECTED";
  const filter: Record<string, unknown> = { _id: new ObjectId(id), moderationStatus: "PENDING" };
  if (typeof version === "number") filter.version = version;
  const result = await db.collection<ReviewDoc>(COLLECTIONS.reviews).updateOne(
    filter,
    {
      $set: {
        moderationStatus: status,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      },
      $inc: { version: 1 },
    },
  );
  if (result.matchedCount === 0) {
    throw new DomainError("NOT_FOUND", "Review not found or already moderated.", 404);
  }
}
