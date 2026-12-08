import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { utcBoundsForColomboRange } from "@/lib/analytics/date-range";

export async function loadRestaurantOrderTrend(from: string, to: string) {
  const { start, end } = utcBoundsForColomboRange(from, to);
  const db = await getDb();
  const rows = await db
    .collection(COLLECTIONS.diningOrders)
    .aggregate<{ _id: string; count: number }>([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Colombo" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 93 },
    ])
    .toArray();
  return rows.map((r) => ({ label: String(r._id), value: r.count }));
}