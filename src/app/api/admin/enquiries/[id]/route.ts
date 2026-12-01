import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toDetailDto } from "@/lib/enquiries/dto";
import { enquiryPatchSchema } from "@/lib/enquiries/validation";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";
import { patchEnquiryMetadata } from "@/server/services/enquiry-crm";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:read");
    const { id } = await ctx.params;
    const doc = await getRoomEnquiryById(id);
    if (!doc) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
    return jsonSuccess({ enquiry: toDetailDto(doc, canViewEnquiryPii(user.role)) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:write", req);
    const { id } = await ctx.params;
    const body = await req.json();
    const parsed = enquiryPatchSchema.safeParse(body);
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid enquiry update.", 400);
    if (!parsed.data.priority && parsed.data.externalBookingReference === undefined) {
      throw new DomainError("VALIDATION_ERROR", "No changes provided.", 400);
    }
    const doc = await patchEnquiryMetadata({
      enquiryId: id,
      actorId: user.id,
      requestId,
      version: parsed.data.version,
      priority: parsed.data.priority,
      externalBookingReference: parsed.data.externalBookingReference,
    });
    return jsonSuccess({ enquiry: toDetailDto(doc, canViewEnquiryPii(user.role)) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}