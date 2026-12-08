import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { adminCreateReservationSchema } from "@/lib/validation/dining";
import { createReservationTransactional } from "@/server/services/dining-operations";
import { listReservationsQuery, type ReservationListQuery, type ReservationStatus } from "@/server/repositories/dining";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

function parseListQuery(url: URL): ReservationListQuery {
  const page = Number(url.searchParams.get("page") ?? "1");
  const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
  const status = url.searchParams.get("status") ?? undefined;
  return {
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 30,
    q: url.searchParams.get("q") ?? undefined,
    status: (status as ReservationStatus | "ALL") ?? undefined,
    date: url.searchParams.get("date") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
    tableId: url.searchParams.get("tableId") ?? undefined,
  };
}

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:reservations:read", req);
    const url = new URL(req.url);
    return jsonSuccess(await listReservationsQuery(parseListQuery(url)), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:reservations:write", req);
    const parsed = adminCreateReservationSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check reservation details.", requestId, 422);
    const saved = await createReservationTransactional({ ...parsed.data, actorId: user.id });
    await writeAuditLog({
      actorId: user.id,
      action: "dining.reservation.create",
      targetType: "reservation",
      targetId: String(saved._id),
      requestId,
      summary: saved.code,
    });
    await emitNotificationEvent({
      eventType: "dining.reservation.created",
      entityType: "dining_reservation",
      entityId: String(saved._id),
      actorId: user.id,
      payload: { code: saved.code, date: saved.date, time: String(saved.startMinutes) },
    });
    scheduleNotificationProcessing();
    return jsonSuccess(
      {
        id: String(saved._id),
        code: saved.code,
        status: saved.status,
        version: saved.version,
        date: saved.date,
        tableId: saved.tableId,
        tableName: saved.tableName,
        guests: saved.guests,
        startMinutes: saved.startMinutes,
        endMinutes: saved.endMinutes,
      },
      requestId,
      201,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}