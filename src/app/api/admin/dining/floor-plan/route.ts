import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { getFloorPlanView } from "@/server/services/dining-operations";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:tables:manage", req);
    return jsonSuccess(await getFloorPlanView(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}