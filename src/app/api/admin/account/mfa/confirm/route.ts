import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { z } from "zod";
import { confirmMfaEnrollment } from "@/server/services/staff-mfa";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";

const schema = z.object({
  otp: z.string().min(6).max(32),
  currentPassword: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "OTP and current password required.", requestId, 422);
    await requireStaffStepUp(user, "account.mfa.enroll.confirm", {
      confirmPassword: parsed.data.currentPassword,
      confirmOtp: parsed.data.otp,
    });
    const data = await confirmMfaEnrollment({
      userId: user.id,
      otp: parsed.data.otp,
      currentPassword: parsed.data.currentPassword,
    });
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}