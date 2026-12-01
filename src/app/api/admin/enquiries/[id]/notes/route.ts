import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { enquiryNoteSchema } from "@/lib/enquiries/validation";
import { listEnquiryNotes, addEnquiryNote } from "@/server/services/enquiry-crm";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("enquiries:notes");
    const { id } = await ctx.params;
    const notes = await listEnquiryNotes(id);
    return jsonSuccess(
      {
        items: notes.map((n) => ({
          id: String(n._id),
          authorId: n.authorId,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:notes", req);
    const { id } = await ctx.params;
    const parsed = enquiryNoteSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid note.", 400);
    const note = await addEnquiryNote({
      enquiryId: id,
      actorId: user.id,
      requestId,
      content: parsed.data.content,
    });
    return jsonSuccess(
      {
        note: {
          id: String(note._id),
          authorId: note.authorId,
          content: note.content,
          createdAt: note.createdAt.toISOString(),
        },
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}