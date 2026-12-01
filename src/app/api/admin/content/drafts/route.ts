import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { createDraftFromLiveEntity, listContentDrafts } from "@/server/services/website-content-cms";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read", req);
    const entityKey = new URL(req.url).searchParams.get("entityKey") ?? undefined;
    const items = await listContentDrafts(entityKey);
    return jsonSuccess({ items }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:write", req);
    const body = (await req.json()) as { entityKey?: string };
    if (!body.entityKey?.trim()) {
      return jsonError("VALIDATION_ERROR", "entityKey is required.", requestId, 422);
    }
    const draft = await createDraftFromLiveEntity({ entityKey: body.entityKey.trim(), actorId: user.id });
    return jsonSuccess({ draft }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}