import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { listOrdersForReservation } from "@/server/repositories/dining";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:reservations:read", req);
    const { id } = await context.params;
    const orders = await listOrdersForReservation(id);
    return jsonSuccess(
      {
        items: orders.map((order) => ({
          id: String(order._id),
          code: order.code,
          total: order.total,
          currency: order.currency,
          status: order.status,
          source: order.source ?? "PUBLIC",
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
