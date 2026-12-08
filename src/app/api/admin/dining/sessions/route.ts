import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import {
  requireDiningAnyPermission,
  requireDiningPermission,
  roleHasDiningPermission,
} from "@/lib/auth/dining-permissions";
import { listActiveSessions } from "@/server/repositories/dining-sessions";
import { openTableSession } from "@/server/services/dining-operations";

const openSchema = z
  .object({
    tableId: z.string().min(1),
    guestCount: z.number().int().min(1),
    source: z.enum(["RESERVATION", "WALK_IN"]),
    reservationId: z.string().optional(),
    waitlistId: z.string().optional(),
    guestDisplayName: z.string().max(120).optional(),
  })
  .strict();

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningAnyPermission(["dining:seating:manage", "dining:orders:write"], req);
    const includeGuestPii = roleHasDiningPermission(user.role, "dining:guest-pii");
    const items = await listActiveSessions();
    return jsonSuccess(
      {
        items: items.map((session) => ({
          _id: String(session._id),
          tableId: session.tableId,
          guestCount: session.guestCount,
          source: session.source,
          status: session.status,
          openedAt: session.openedAt,
          ...(includeGuestPii
            ? {
                guestDisplayName: session.guestDisplayName,
                reservationId: session.reservationId,
                waitlistId: session.waitlistId,
              }
            : {}),
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:seating:manage", req);
    const parsed = openSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Invalid seating session.", requestId, 422);
    const session = await openTableSession({
      ...parsed.data,
      actorId: user.id,
      requestId,
    });
    return jsonSuccess({ session }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}