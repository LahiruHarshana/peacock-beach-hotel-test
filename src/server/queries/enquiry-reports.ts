import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export type EnquiryReportsSnapshot = {
  totalNonSpam: number;
  byStatus: { status: string; count: number }[];
  byChannel: { channel: string; count: number }[];
  byRoom: { roomTitle: string; count: number }[];
  converted: number;
  unassignedActive: number;
  followUpCompleted: number;
  followUpPending: number;
  conversionRate: number | null;
  receivedByDay: { day: string; count: number }[];
};

const METRIC_STATUSES_EXCLUDED = ["SPAM"] as const;

export async function loadEnquiryReports(from?: string, to?: string): Promise<EnquiryReportsSnapshot> {
  const db = await getDb();
  const match: Record<string, unknown> = { "crm.status": { $nin: [...METRIC_STATUSES_EXCLUDED] } };
  const createdRange: { $gte?: Date; $lte?: Date } = {};
  if (from?.trim()) createdRange.$gte = new Date(`${from.trim()}T00:00:00.000Z`);
  if (to?.trim()) createdRange.$lte = new Date(`${to.trim()}T23:59:59.999Z`);
  if (createdRange.$gte || createdRange.$lte) match.createdAt = createdRange;

  const baseMatch = { ...match };

  const [byStatus, byChannel, byRoom, converted, unassignedActive, followUpCompleted, followUpPending, totalNonSpam] =
    await Promise.all([
      db
        .collection(COLLECTIONS.roomEnquiries)
        .aggregate<{ _id: string; count: number }>([
          { $match: baseMatch },
          { $group: { _id: { $ifNull: ["$crm.status", "UNCLASSIFIED"] }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray(),
      db
        .collection(COLLECTIONS.roomEnquiries)
        .aggregate<{ _id: string; count: number }>([
          { $match: baseMatch },
          { $group: { _id: "$channel", count: { $sum: 1 } } },
        ])
        .toArray(),
      db
        .collection(COLLECTIONS.roomEnquiries)
        .aggregate<{ _id: string; count: number }>([
          { $match: baseMatch },
          { $group: { _id: { $ifNull: ["$roomTitle", "Unspecified"] }, count: { $sum: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 12 },
        ])
        .toArray(),
      db.collection(COLLECTIONS.roomEnquiries).countDocuments({ ...baseMatch, "crm.status": "CONVERTED" }),
      db.collection(COLLECTIONS.roomEnquiries).countDocuments({
        ...baseMatch,
        "crm.status": { $in: ["NEW", "CONTACTED", "IN_DISCUSSION", "AWAITING_CONFIRMATION", "UNCLASSIFIED"] },
        $or: [{ "crm.assignedStaffId": null }, { "crm.assignedStaffId": { $exists: false } }],
      }),
      db.collection(COLLECTIONS.enquiryFollowUps).countDocuments({ status: "COMPLETED" }),
      db.collection(COLLECTIONS.enquiryFollowUps).countDocuments({ status: "PENDING" }),
      db.collection(COLLECTIONS.roomEnquiries).countDocuments(baseMatch),
    ]);

  const receivedByDay = await db
    .collection(COLLECTIONS.roomEnquiries)
    .aggregate<{ _id: string; count: number }>([
      { $match: baseMatch },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Colombo" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 31 },
    ])
    .toArray();

  const conversionRate = totalNonSpam > 0 ? converted / totalNonSpam : null;

  return {
    totalNonSpam,
    byStatus: byStatus.map((r) => ({ status: String(r._id), count: r.count })),
    byChannel: byChannel.map((r) => ({ channel: String(r._id), count: r.count })),
    byRoom: byRoom.map((r) => ({ roomTitle: String(r._id), count: r.count })),
    converted,
    unassignedActive,
    followUpCompleted,
    followUpPending,
    conversionRate,
    receivedByDay: receivedByDay.map((r) => ({ day: String(r._id), count: r.count })),
  };
}
