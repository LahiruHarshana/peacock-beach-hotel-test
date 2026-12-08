import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { getRestaurantOverview } from "@/server/services/dining-operations";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:kitchen:read", req);
    const overview = await getRestaurantOverview();
    return jsonSuccess(
      {
        refreshedAt: new Date().toISOString(),
        polling: true,
        queue: overview.kitchenQueue,
        activeOrders: overview.metrics.activeOrders,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}