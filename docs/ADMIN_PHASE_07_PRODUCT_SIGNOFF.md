# Phase 07 — Staff & Security Product Sign-Off (Development)

**Date:** 2026-12-02  
**Includes:** Phase 07 foundation + Phase 07.1 authentication security, MFA, access requests  
**Public website:** Protected; **49 media slots verified (0 issues)**

---

## Executive sign-off

**Development sign-off: APPROVED WITH DOCUMENTED LIMITATIONS** — suitable for owner-controlled staging cutover. MFA and session enforcement are implemented and integration-tested; full 22-step Playwright staff lifecycle matrix remains **PARTIAL**.

**Phase 08:** Not started.

---

## Legacy JWT cutover policy

| Setting | Behavior |
|---------|----------|
| `PEACOCK_LEGACY_JWT_ALLOW` unset or `0` | JWT **must** include valid `staffSessionId` (default for CI/E2E) |
| `PEACOCK_LEGACY_JWT_ALLOW=1` | Temporary `tokenVersion`-only compat when `staffSessionId` absent |
| Production target | `0` + staff re-login after deployment |

**Verification:** Unit tests in `staff-session-policy.test.ts`. E2E uses `PEACOCK_LEGACY_JWT_ALLOW=0`.

---

## Session revocation guarantees

| Event | Mechanism | Verified |
|-------|-----------|----------|
| Deactivate | `tokenVersion` bump + revoke sessions | Integration (Phase 07) |
| Role change | `tokenVersion` bump + revoke sessions | Integration |
| Password reset/change | `tokenVersion` bump + revoke sessions | Integration |
| Individual revoke | `staff_sessions` status REVOKED | API + UI |
| Expired session | `expiresAt` + validation | Server-side |
| Legacy JWT without session | Denied when cutover `0` | Policy test |

---

## MFA (TOTP)

| Capability | Status |
|------------|--------|
| Enrollment + OTP confirm | **COMPLETED** |
| AES-256-GCM secret at rest | **COMPLETED** (`STAFF_MFA_ENCRYPTION_KEY` or dev-derived) |
| Login gate (no session without OTP) | **COMPLETED** (`MfaRequired` + credentials `otp`/`recoveryCode`) |
| Recovery codes (hashed, single-use) | **COMPLETED** |
| Disable MFA | **COMPLETED** |
| Integration tests | **PASS** (`staff-mfa.integration.test.ts`) |
| Mandatory production MFA | **NOT_ENABLED** (owner policy) |

---

## Access requests

| Capability | Status |
|------------|--------|
| Submit (predefined roles) | **COMPLETED** |
| OWNER review + step-up password | **COMPLETED** |
| Secure assign on approve | **COMPLETED** |
| Self-approval blocked | **COMPLETED** |
| External notifications | **NOT_IMPLEMENTED** (Phase 09) |

---

## High-risk step-up

Password (+ MFA when enabled) verification via `verifyStepUpCredentials` for access-request approval. **PARTIAL** on other staff mutations (role route can be extended with `confirmPassword`).

---

## OWNER protection

Transactional `assertOwnerMutationAllowed`, self-deactivate block, concurrent demotion integration test — **VERIFIED** (prior + 07.1 pass).

---

## Quality gates (07.1 final)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` | **70 passed**, 39 skipped |
| `pnpm test:integration` | **39/39 passed** (17 files) |
| `pnpm build` | **PASS** |
| `pnpm media:verify-slots` | **49 / 0** |
| Full `pnpm test:e2e` | **150 passed**, **2 skipped** |

---

## Skipped Playwright (reasons)

| Skip | Reason |
|------|--------|
| `auth.setup` optional roles | Env credentials not set (documented) |
| Media mutations | No assets in DB — **mitigate with fixtures in future pass** |
| Reservations | No slot for chosen date — **fixture gap** |

---

## Production prerequisites

1. Set `STAFF_MFA_ENCRYPTION_KEY` (32-byte base64).
2. Set `PEACOCK_LEGACY_JWT_ALLOW=0` after staff re-login window.
3. Apply indexes (`staff_mfa_credentials`, `staff_access_requests`, `staff_step_up_proofs`).
4. Document MFA recovery and OWNER recovery procedures.
5. No automatic production session flush or MFA enrollment.

---

## Phase 08 readiness

Internal access requests and MFA foundation support workflow automation **after** staging verification of login flows and cutover policy.

**Git:** No automatic commit or push.