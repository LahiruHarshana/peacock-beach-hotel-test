import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { utcBoundsForColomboRange } from "@/lib/analytics/date-range";

export async function loadSecurityAnalytics(from: string, to: string) {
  const { start, end } = utcBoundsForColomboRange(from, to);
  const db = await getDb();
  const match = { at: { $gte: start, $lte: end } };

  const grouped = await db
    .collection(COLLECTIONS.staffSecurityEvents)
    .aggregate<{ _id: string; count: number }>([{ $match: match }, { $group: { _id: "$eventType", count: { $sum: 1 } } }])
    .toArray();

  const byType = Object.fromEntries(grouped.map((row) => [String(row._id), row.count]));
  const [activeAccounts, activeSessions] = await Promise.all([
    db.collection(COLLECTIONS.users).countDocuments({ status: "ACTIVE" }),
    db.collection(COLLECTIONS.staffSessions).countDocuments({ status: "ACTIVE" }),
  ]);

  return {
    from,
    to,
    eventsByType: byType,
    successfulLogins: byType["login.success"] ?? 0,
    failedLogins: byType["login.failure"] ?? 0,
    activeAccounts,
    activeSessions,
    notes: ["Event counts reflect staff_security_events only; no synthetic history."],
  };
}