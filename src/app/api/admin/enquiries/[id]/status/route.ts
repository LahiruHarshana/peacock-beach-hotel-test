import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toDetailDto } from "@/lib/enquiries/dto";
import { enquiryStatusSchema } from "@/lib/enquiries/validation";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";
import { changeEnquiryStatus } from "@/server/services/enquiry-crm";

type Params = Promise<{ id: string }>;

export async function POST(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:write", req);
    const { id } = await ctx.params;
    const parsed = enquiryStatusSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid status payload.", 400);
    await changeEnquiryStatus({
      enquiryId: id,
      actorId: user.id,
      requestId,
      ...parsed.data,
    });
    const doc = await getRoomEnquiryById(id);
    if (!doc) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
    return jsonSuccess({ enquiry: toDetailDto(doc, canViewEnquiryPii(user.role)) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}