import { orderStatusSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { AuthError } from "@/lib/auth/errors";
import { requireDiningPermission, roleHasDiningPermission } from "@/lib/auth/dining-permissions";
import { transitionKitchenOrderStatus } from "@/server/services/dining-operations";
import { getOrderById, getReservationById } from "@/server/repositories/dining";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:orders:read", req);
    const { id } = await context.params;
    const order = await getOrderById(id);
    if (!order) return jsonError("NOT_FOUND", "Order not found.", requestId, 404);
    const linked = order.reservationId ? await getReservationById(order.reservationId) : null;
    const reservation = linked
      ? {
          id: String(linked._id),
          code: linked.code,
          date: linked.date,
          startMinutes: linked.startMinutes,
          guests: linked.guests,
          tableName: linked.tableName,
          status: linked.status,
        }
      : null;
    return jsonSuccess({ order: { ...order, id: String(order._id) }, reservation }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:orders:read", req);
    const { id } = await context.params;
    const parsed = orderStatusSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Choose a status.", requestId, 422);
    const next = parsed.data.status;
    const kitchenStep = next === "PREPARING" || next === "READY";
    const serviceStep = next === "COMPLETED";
    if (kitchenStep && !roleHasDiningPermission(user.role, "dining:kitchen:write")) {
      throw new AuthError("FORBIDDEN", "Kitchen permission required.");
    }
    if (serviceStep && !roleHasDiningPermission(user.role, "dining:orders:write")) {
      throw new AuthError("FORBIDDEN", "Order service permission required.");
    }
    if (next === "CANCELLED" && !roleHasDiningPermission(user.role, "dining:orders:write")) {
      throw new AuthError("FORBIDDEN", "You cannot cancel this order.");
    }
    const saved = await transitionKitchenOrderStatus({
      id,
      status: parsed.data.status,
      version: parsed.data.version,
      actorId: user.id,
      requestId,
    });
    return jsonSuccess({ id, status: saved.status, version: saved.version, statusAt: saved.statusAt }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
