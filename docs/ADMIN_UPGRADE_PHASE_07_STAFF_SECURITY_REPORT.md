# Phase 07 — Staff Management & Security Report

**Date:** 2026-12-02  
**Status:** Development sign-off with documented limitations  
**Public website:** Protected paths unchanged; **49 media slots verified (0 issues)**

---

## Executive summary

Phase 07 extends Admin V2 with a **Staff & Security** workspace: granular `staff:*` permissions (OWNER-only by default), staff directory and profile lifecycle, departments, read-only role matrix, session registry with revocation, login lockout and security events, password reset and self-service password change, and OWNER / self-service safety rules. Authentication remains **NextAuth JWT + credentials** with **`tokenVersion`** invalidation and **new `staff_sessions` records** for revocable sessions.

**MFA:** **IMPLEMENTED** in Phase 07.1 — TOTP + recovery codes; see `docs/ADMIN_PHASE_07_PRODUCT_SIGNOFF.md`.  
**Access requests:** **IMPLEMENTED** (internal workflow; no external notifications).  
**Phase 08:** Not started.

---

## Existing authentication (inspected)

| Component | Finding |
|-----------|---------|
| Session strategy | JWT (`maxAge` 8h) |
| Authorization source of truth | MongoDB user record + `tokenVersion` via `resolveStaffAccess` |
| Password hashing | Argon2 (`@node-rs/argon2`) |
| Rate limiting | Email-scoped login buckets |
| Legacy alias | `users:manage` → Website settings only (unchanged) |

**Phase 07 additions:** per-account failed login counter, temporary `lockedUntil`, `staff_sessions` validation when `staffSessionId` present, security event collection.

---

## Implementation status matrix

| Capability | Implementation | Verification |
|------------|----------------|--------------|
| Staff overview | COMPLETED | Integration + E2E API |
| Staff directory / CRUD profile | COMPLETED | E2E UI partial |
| Staff create + one-time token | COMPLETED | Integration |
| Role assignment | COMPLETED | Integration |
| OWNER protection | COMPLETED | Integration |
| Departments | COMPLETED | API + UI partial |
| Role matrix (read-only) | COMPLETED | UI + API |
| Session registry / revoke | COMPLETED | Integration partial |
| Security activity feed | COMPLETED | UI |
| Account self-service | COMPLETED | E2E |
| Password reset token flow | COMPLETED | Integration |
| Login lockout | COMPLETED | Unit / auth code |
| MFA | NOT_IMPLEMENTED | — |
| Access requests | NOT_IMPLEMENTED | — |
| Full 23-step Playwright matrix | PARTIAL | API + navigation |
| Dining OpenAPI parity | PARTIAL | check-in-and-seat documented; not exhaustively re-audited |
| Phase 06 media parallel matrix | PARTIAL | Prior room race test retained |
| Public checksum baseline | UNVERIFIED | Slot verify only |

---

## Session architecture

1. Successful login creates `staff_sessions` document; JWT carries `staffSessionId`.
2. `getAdminSessionUser` validates session **ACTIVE**, unexpired, and `tokenVersion` match.
3. Role change, deactivation, password change, and revoke-all **increment `tokenVersion`** and revoke sessions.
4. JWTs without `staffSessionId` (pre-Phase 07 sessions) still honor `tokenVersion` only until re-login.

---

## OWNER protection

- Cannot deactivate self.
- Cannot assign OWNER without being OWNER.
- Cannot change own role.
- `assertOwnerMutationAllowed` blocks last active OWNER demotion/deactivation inside transactions.
- Concurrent demotion integration test guards zero-owner outcome when multiple owners exist.

---

## MFA and access requests

| Module | Status | Blocker |
|--------|--------|---------|
| TOTP MFA | NOT_IMPLEMENTED | Login flow must gate session until OTP verified; no decorative settings |
| Access requests | NOT_IMPLEMENTED | No approved notification provider; navigation omitted |

---

## Quality gates (this pass)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| `pnpm test` | **68 passed**, 38 skipped |
| `pnpm test:integration` | **38/38 passed** (16 files) |
| `pnpm build` | PASS |
| `pnpm media:verify-slots` | **49 slots, 0 issues** |
| Staff Playwright | **20 passed** (workflows + viewports) |
| Full `pnpm test:e2e` | UNVERIFIED this pass after build |

---

## Skipped Playwright tests (identified)

| Skip reason | Location |
|-------------|----------|
| No media assets in isolated DB | `admin-media-mutations.spec.ts` |
| No availability slots for date | `admin-reservation-workflows.spec.ts` |
| Missing optional role credentials | `auth.setup.ts` |

---

## Phase 05 / 06 regression (focused close-out)

| Item | Status |
|------|--------|
| Check-in-and-seat integration | VERIFIED (existing suite) |
| Dining OpenAPI check-in-and-seat | COMPLETED in OpenAPI |
| Media slot verify | **49 / 0 issues** |
| Dark theme media viewports | PARTIAL (staff dark snapshot added; media dark not re-run) |
| Simultaneous archive (all CMS paths) | PARTIAL |

---

## Original website preservation

No edits to `src/app/[locale]/**`, `public/**`, site components, or original media assets. Permanent media deletion remains disabled.

---

## Production prerequisites (owner-controlled)

1. Apply new indexes (`staff_*` collections) on non-production first via `ensureDatabaseIndexes`.
2. Plan staff role assignments deliberately (`staff:*` is OWNER-only in code).
3. Deliver one-time setup/reset tokens through approved channels (not email automation).
4. Re-login all staff after cutover to populate `staff_sessions`.
5. Do not run destructive staff operations on production without backup.

---

## Phase 08 readiness

Staff foundation is sufficient for workflow automation **after** staging verification of session revocation, OWNER invariants, and optional MFA design approval.

**Git:** No automatic commit or push.