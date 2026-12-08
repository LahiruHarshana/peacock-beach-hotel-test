import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { listDiningActivities } from "@/server/repositories/dining-activities";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:orders:read", req);
    const { id } = await context.params;
    const limit = Number(new URL(req.url).searchParams.get("limit") ?? "50");
    const items = await listDiningActivities("order", id, Math.min(Math.max(limit, 1), 100));
    return jsonSuccess({ items }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}