import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { runMediaHealthPreflight } from "@/server/services/media-dam";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:health:read", req);
    return jsonSuccess(await runMediaHealthPreflight(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:health:read", req);
    const report = await runMediaHealthPreflight();
    return jsonSuccess({ ...report, triggeredBy: user.id }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}