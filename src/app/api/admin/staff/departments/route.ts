import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { departmentCreateSchema } from "@/lib/validation/staff";
import { countStaffInDepartment, createStaffDepartment, listStaffDepartments } from "@/server/repositories/staff-departments";
import { runInTransaction } from "@/lib/db/transaction";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:read", req);
    const rows = await listStaffDepartments(true);
    const withCounts = await Promise.all(
      rows.map(async (row) => ({
        id: String(row._id),
        name: row.name,
        slug: row.slug,
        description: row.description ?? null,
        active: row.active,
        version: row.version,
        staffCount: await countStaffInDepartment(String(row._id)),
      })),
    );
    return jsonSuccess({ items: withCounts }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:departments:manage", req);
    const parsed = departmentCreateSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check department fields.", requestId, 422);
    const doc = await runInTransaction(async ({ session }) => {
      const created = await createStaffDepartment(parsed.data, actor.id, session);
      await recordStaffSecurityEvent(
        {
          eventType: "staff.department.created",
          actorId: actor.id,
          outcome: "success",
          newState: created.name,
          requestId,
        },
        session,
      );
      return created;
    });
    return jsonSuccess(
      {
        id: String(doc._id),
        name: doc.name,
        slug: doc.slug,
        description: doc.description ?? null,
        active: doc.active,
        version: doc.version,
        staffCount: 0,
      },
      requestId,
      201,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}