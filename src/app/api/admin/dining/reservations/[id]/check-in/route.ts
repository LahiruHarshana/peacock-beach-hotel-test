import { reservationCheckInSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { checkInReservation } from "@/server/services/dining-reservation-allocation";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:reservations:write", req);
    const { id } = await context.params;
    const parsed = reservationCheckInSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check check-in details.", requestId, 422);
    const saved = await checkInReservation({
      id,
      version: parsed.data.version,
      tableId: parsed.data.tableId,
      actorId: user.id,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "dining.reservation.check_in",
      targetType: "reservation",
      targetId: id,
      requestId,
      summary: parsed.data.tableId,
    });
    return jsonSuccess({ id, version: saved.version, checkedInAt: saved.operational?.checkedInAt }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}