import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { departmentUpdateSchema } from "@/lib/validation/staff";
import { countStaffInDepartment, getStaffDepartment, updateStaffDepartment } from "@/server/repositories/staff-departments";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:departments:manage", req);
    const { id } = await ctx.params;
    const parsed = departmentUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check department fields.", requestId, 422);
    const doc = await updateStaffDepartment(id, parsed.data);
    return jsonSuccess(
      {
        id: String(doc._id),
        name: doc.name,
        slug: doc.slug,
        description: doc.description ?? null,
        active: doc.active,
        version: doc.version,
        staffCount: await countStaffInDepartment(id),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:read", req);
    const { id } = await ctx.params;
    const doc = await getStaffDepartment(id);
    if (!doc) return jsonError("NOT_FOUND", "Department not found.", requestId, 404);
    return jsonSuccess(
      {
        id: String(doc._id),
        name: doc.name,
        slug: doc.slug,
        description: doc.description ?? null,
        active: doc.active,
        version: doc.version,
        staffCount: await countStaffInDepartment(id),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}