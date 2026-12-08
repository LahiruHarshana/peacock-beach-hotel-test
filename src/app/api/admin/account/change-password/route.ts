import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { changePasswordSchema } from "@/lib/validation/staff";
import { changeOwnPassword } from "@/server/services/staff-admin";

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const parsed = changePasswordSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check password fields.", requestId, 422);
    await changeOwnPassword({
      userId: user.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      sessionId: user.staffSessionId,
    });
    return jsonSuccess({ changed: true, reauthenticate: true }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}