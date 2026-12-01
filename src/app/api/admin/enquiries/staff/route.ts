import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listAssignableStaff } from "@/server/repositories/users";

export async function GET() {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("enquiries:assign");
    return jsonSuccess({ items: await listAssignableStaff() }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}