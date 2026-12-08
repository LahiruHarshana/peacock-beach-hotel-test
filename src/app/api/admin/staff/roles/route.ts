import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { buildRolePermissionMatrix } from "@/lib/staff/role-matrix";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:roles:read", req);
    const db = await getDb();
    const counts = await db
      .collection(COLLECTIONS.users)
      .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$role", count: { $sum: 1 } } }])
      .toArray();
    const countMap = Object.fromEntries(counts.map((row) => [row._id, row.count]));
    const matrix = buildRolePermissionMatrix().map((row) => ({
      ...row,
      staffCount: countMap[row.role] ?? 0,
    }));
    return jsonSuccess(
      {
        roles: matrix,
        notes: [
          "users:manage gates Website settings (legacy alias).",
          "Staff administration requires explicit staff:* permissions (OWNER only by default).",
        ],
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}