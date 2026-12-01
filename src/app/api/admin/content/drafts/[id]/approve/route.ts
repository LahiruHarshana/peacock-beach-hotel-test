import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { approveDraft } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:approve", req);
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as { note?: string };
    const draft = await approveDraft(id, user.id, body.note);
    return jsonSuccess({ draft }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}