import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toDetailDto } from "@/lib/enquiries/dto";
import { logCommunicationSchema } from "@/lib/enquiries/validation";
import { getRoomEnquiryById } from "@/server/repositories/room-enquiries";
import { logEnquiryCommunication } from "@/server/services/enquiry-crm";

type Params = Promise<{ id: string }>;

export async function POST(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:write", req);
    if (!canViewEnquiryPii(user.role)) {
      throw new DomainError("FORBIDDEN", "PII permission required to log communication.", 403);
    }
    const { id } = await ctx.params;
    const parsed = logCommunicationSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid communication log.", 400);
    await logEnquiryCommunication({
      enquiryId: id,
      actorId: user.id,
      requestId,
      version: parsed.data.version,
      channel: parsed.data.channel,
      summary: parsed.data.summary,
    });
    const doc = await getRoomEnquiryById(id);
    if (!doc) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
    return jsonSuccess({ enquiry: toDetailDto(doc, true) }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}