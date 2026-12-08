import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { findDuplicateChecksumGroups } from "@/server/services/media-dam";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    const limit = Number(new URL(req.url).searchParams.get("limit") ?? "30");
    return jsonSuccess({ groups: await findDuplicateChecksumGroups(limit) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}