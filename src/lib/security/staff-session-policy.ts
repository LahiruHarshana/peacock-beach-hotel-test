import "server-only";

/**
 * Legacy JWT cutover (Phase 07.1):
 * - `PEACOCK_LEGACY_JWT_ALLOW=1` — temporary: JWT without `staffSessionId` may pass tokenVersion-only checks (development migration only).
 * - Unset or `0` — every authenticated admin request must have a valid `staff_sessions` row (production target).
 * - Does not auto-invalidate existing cookies; missing session id causes re-login at next protected request.
 */
export function legacyJwtWithoutSessionAllowed(): boolean {
  return process.env.PEACOCK_LEGACY_JWT_ALLOW === "1";
}

export function describeLegacyJwtCutover(): {
  mode: "session_required" | "legacy_compat";
  enforcement: string;
  removal: string;
} {
  if (legacyJwtWithoutSessionAllowed()) {
    return {
      mode: "legacy_compat",
      enforcement: "tokenVersion + MongoDB user record only when staffSessionId absent",
      removal: "Set PEACOCK_LEGACY_JWT_ALLOW=0 and require staff re-login before production cutover",
    };
  }
  return {
    mode: "session_required",
    enforcement: "staffSessionId must reference an ACTIVE staff_sessions document matching tokenVersion",
    removal: "Already enforced in this environment",
  };
}