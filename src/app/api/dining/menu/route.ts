import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { mapPublicMenuItems } from "@/lib/dining/public-menu";
import { listMenu } from "@/server/repositories/dining";

export async function GET() {
  const requestId = getRequestId();
  try {
    const items = await listMenu(true);
    return jsonSuccess(mapPublicMenuItems(items), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
