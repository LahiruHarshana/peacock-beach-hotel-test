import { reservationCheckInSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { checkInAndSeatReservation } from "@/server/services/dining-reservation-allocation";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:seating:manage", req);
    const { id } = await context.params;
    const parsed = reservationCheckInSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check seating details.", requestId, 422);
    const session = await checkInAndSeatReservation({
      id,
      version: parsed.data.version,
      tableId: parsed.data.tableId,
      actorId: user.id,
      requestId,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "dining.reservation.check_in_and_seat",
      targetType: "reservation",
      targetId: id,
      requestId,
      summary: parsed.data.tableId,
    });
    return jsonSuccess({ sessionId: String(session._id), tableId: session.tableId, reservationId: id }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}