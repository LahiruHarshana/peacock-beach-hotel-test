import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { z } from "zod";
import { beginMfaEnrollment } from "@/server/services/staff-mfa";

const schema = z.object({ currentPassword: z.string().min(8).max(128) });

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Password required.", requestId, 422);
    const data = await beginMfaEnrollment({
      userId: user.id,
      email: user.email,
      currentPassword: parsed.data.currentPassword,
    });
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}