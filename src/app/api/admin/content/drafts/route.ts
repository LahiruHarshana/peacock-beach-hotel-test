import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import type { WebsiteContentDraftStatus } from "@/lib/content/cms-types";
import { createDraftFromLiveEntity, listContentDrafts } from "@/server/services/website-content-cms";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read", req);
    const sp = new URL(req.url).searchParams;
    const result = await listContentDrafts({
      entityKey: sp.get("entityKey") ?? undefined,
      status: (sp.get("status") as WebsiteContentDraftStatus | null) ?? undefined,
      authorId: sp.get("authorId") ?? undefined,
      q: sp.get("q") ?? undefined,
      page: Number(sp.get("page")) || undefined,
      limit: Number(sp.get("limit")) || undefined,
    });
    return jsonSuccess(result, requestId);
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
    const draft = await createDraftFromLiveEntity({
      entityKey: body.entityKey.trim(),
      actorId: user.id,
      role: user.role,
    });
    return jsonSuccess({ draft }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}