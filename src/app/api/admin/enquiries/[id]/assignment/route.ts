import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toDetailDto } from "@/lib/enquiries/dto";
import { enquiryAssignmentSchema } from "@/lib/enquiries/validation";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";
import { assignEnquiry } from "@/server/services/enquiry-crm";
import { assertAssignableStaffId } from "@/server/services/enquiry-assignment";

type Params = Promise<{ id: string }>;

export async function PUT(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:assign", req);
    const { id } = await ctx.params;
    const parsed = enquiryAssignmentSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid assignment payload.", 400);
    await assertAssignableStaffId(parsed.data.assignedStaffId);
    await assignEnquiry({
      enquiryId: id,
      actorId: user.id,
      requestId,
      version: parsed.data.version,
      assignedStaffId: parsed.data.assignedStaffId,
    });
    const doc = await getRoomEnquiryById(id);
    if (!doc) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
    return jsonSuccess({ enquiry: toDetailDto(doc, canViewEnquiryPii(user.role)) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}