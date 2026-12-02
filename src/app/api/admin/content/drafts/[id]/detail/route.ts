import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { getContentDraftEditorPayload } from "@/server/services/website-content-cms";
import { assertEntityAccess } from "@/lib/content/cms-permissions";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:read", req);
    const { id } = await params;
    const payload = await getContentDraftEditorPayload(id);
    assertEntityAccess(user.role, payload.draft.entityKey, "read");
    return jsonSuccess(payload, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}