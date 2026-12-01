import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listContentRevisions } from "@/server/services/website-content-cms";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read", req);
    const entityKey = new URL(req.url).searchParams.get("entityKey") ?? "";
    if (!entityKey) return jsonError("VALIDATION_ERROR", "entityKey is required.", requestId, 422);
    const items = await listContentRevisions(entityKey);
    return jsonSuccess({ items }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}