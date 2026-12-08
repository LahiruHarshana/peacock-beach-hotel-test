import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError, DomainError } from "@/lib/errors/api";
import { requireDiningPermission, roleHasDiningPermission } from "@/lib/auth/dining-permissions";
import { csvEscapeCell } from "@/lib/enquiries/csv";
import { getRestaurantReports } from "@/server/services/dining-operations";

const querySchema = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:reports", req);
    const sp = new URL(req.url).searchParams;
    const parsed = querySchema.safeParse({ from: sp.get("from"), to: sp.get("to") });
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "from and to dates (YYYY-MM-DD) are required.", requestId, 422);
    const snapshot = await getRestaurantReports(parsed.data.from, parsed.data.to);

    if (sp.get("format") === "csv") {
      if (!roleHasDiningPermission(user.role, "dining:reports")) {
        throw new DomainError("FORBIDDEN", "Restaurant reports export permission required.", 403);
      }
      const lines = [
        "metric,value",
        `reservation_total,${snapshot.reservationTotal}`,
        `guest_arrivals,${snapshot.guestArrivals}`,
        `walk_in_sessions,${snapshot.walkInSessionCount}`,
        `waitlist_volume,${snapshot.waitlistVolume}`,
        `order_volume,${snapshot.orderVolume}`,
        `gross_recorded_order_value,${snapshot.grossRecordedOrderValue}`,
        `no_show_rate,${snapshot.noShowRate}`,
        `cancellation_rate,${snapshot.cancellationRate}`,
        `avg_seating_minutes,${snapshot.averageSeatingDurationMinutes ?? ""}`,
        "",
        "reservation_status,count",
        ...snapshot.reservationsByStatus.map((row) => `${csvEscapeCell(row._id)},${row.count}`),
        "",
        "popular_item,quantity",
        ...snapshot.popularMenuItems.map((row) => `${csvEscapeCell(row._id)},${row.quantity}`),
      ];
      return new Response(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="restaurant-reports.csv"',
          "x-request-id": requestId,
        },
      });
    }

    return jsonSuccess(snapshot, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}