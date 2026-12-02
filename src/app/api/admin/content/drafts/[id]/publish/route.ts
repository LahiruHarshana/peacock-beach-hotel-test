import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { publishApprovedDraft } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:publish", req);
    const { id } = await params;
    const draft = await publishApprovedDraft({ id, actorId: user.id, role: user.role, requestId });
    return jsonSuccess({ draft }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}