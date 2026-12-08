import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { effectivePermissions, getStaffById } from "@/server/services/staff-admin";
import { listStaffSessions } from "@/server/repositories/staff-sessions";
import { listStaffSecurityEvents } from "@/server/repositories/staff-security-events";
import { getStaffDepartment } from "@/server/repositories/staff-departments";
import { getMfaCredentials } from "@/server/services/staff-mfa";
import { describeLegacyJwtCutover } from "@/lib/security/staff-session-policy";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const profile = await getStaffById(user.id);
    if (!profile) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const department = profile.departmentId ? await getStaffDepartment(profile.departmentId) : null;
    const sessions = await listStaffSessions({ page: 1, pageSize: 20, userId: user.id, status: "ACTIVE" });
    const events = await listStaffSecurityEvents({ page: 1, pageSize: 15, targetUserId: user.id });
    const mfa = await getMfaCredentials(user.id);
    void req;
    return jsonSuccess(
      {
        profile: {
          ...profile,
          departmentName: department?.name ?? null,
        },
        effectivePermissions: effectivePermissions(user.role),
        currentSessionId: user.staffSessionId ?? null,
        sessionPolicy: describeLegacyJwtCutover(),
        activeSessions: sessions.items.map((row) => ({
          id: String(row._id),
          lastActivityAt: row.lastActivityAt.toISOString(),
          expiresAt: row.expiresAt.toISOString(),
          isCurrent: String(row._id) === user.staffSessionId,
        })),
        recentSecurityEvents: events.items,
        mfaStatus: mfa?.enabled ? ("ENABLED" as const) : mfa?.pendingSecretCiphertext ? ("ENROLLING" as const) : ("DISABLED" as const),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}