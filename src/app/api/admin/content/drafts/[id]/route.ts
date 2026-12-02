import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { getContentDraft, updateContentDraft } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read");
    const { id } = await params;
    const draft = await getContentDraft(id);
    if (!draft) return jsonError("NOT_FOUND", "Draft not found.", requestId, 404);
    return jsonSuccess({ draft }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:write", req);
    const { id } = await params;
    const body = (await req.json()) as {
      version?: number;
      mediaFields?: unknown;
      translationFields?: Record<string, { en?: string; ru?: string }>;
    };
    if (typeof body.version !== "number" || !Array.isArray(body.mediaFields)) {
      return jsonError("VALIDATION_ERROR", "version and mediaFields are required.", requestId, 422);
    }
    const draft = await updateContentDraft({
      id,
      actorId: user.id,
      expectedVersion: body.version,
      mediaFields: body.mediaFields as never,
      translationFields: body.translationFields,
    });
    return jsonSuccess({ draft }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}