import { rescheduleReservationSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { rescheduleReservationWithAllocation } from "@/server/services/dining-reservation-allocation";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:reservations:write", req);
    const { id } = await context.params;
    const parsed = rescheduleReservationSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check reschedule details.", requestId, 422);
    const saved = await rescheduleReservationWithAllocation({
      id,
      version: parsed.data.version,
      date: parsed.data.date,
      time: parsed.data.time,
      tableId: parsed.data.tableId,
      actorId: user.id,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "dining.reservation.reschedule",
      targetType: "reservation",
      targetId: id,
      requestId,
      summary: `${saved.date}@${parsed.data.time}`,
    });
    return jsonSuccess(
      {
        id,
        version: saved.version,
        date: saved.date,
        startMinutes: saved.startMinutes,
        endMinutes: saved.endMinutes,
        tableId: saved.tableId,
        tableName: saved.tableName,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}