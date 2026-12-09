import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { mapPublicMenuItems } from "@/lib/dining/public-menu";
import { listMenu } from "@/server/repositories/dining";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const q = new URL(req.url).searchParams.get("q");
    const search = q?.trim() ? q.trim().slice(0, 80) : undefined;
    const items = await listMenu(true, search ? { search } : undefined);
    return jsonSuccess(mapPublicMenuItems(items), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
