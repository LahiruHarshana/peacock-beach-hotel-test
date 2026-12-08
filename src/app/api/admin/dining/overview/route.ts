import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { getRestaurantOverview } from "@/server/services/dining-operations";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:reservations:read", req);
    return jsonSuccess(await getRestaurantOverview(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}