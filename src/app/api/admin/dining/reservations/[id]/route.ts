import { reservationStatusSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { transitionReservationStatus } from "@/server/services/dining-operations";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:reservations:write", req);
    const { id } = await context.params;
    const parsed = reservationStatusSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Choose a status.", requestId, 422);
    const saved = await transitionReservationStatus({
      id,
      status: parsed.data.status,
      version: parsed.data.version,
      actorId: user.id,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "dining.reservation.status",
      targetType: "reservation",
      targetId: id,
      requestId,
      summary: saved.status,
    });
    return jsonSuccess({ id, status: saved.status, version: saved.version }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
