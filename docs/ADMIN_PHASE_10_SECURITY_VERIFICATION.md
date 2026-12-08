# Phase 10 — Security Verification

**Date:** 2026-12-08  
**Method:** Source review + existing integration/E2E coverage (not a third-party pen test).

## Authentication & sessions

| Control | Status | Notes |
|---------|--------|-------|
| Argon2 password hashing | **VERIFIED** | `lib/auth/password` |
| Inactive/disabled account rejection | **VERIFIED** | `auth.ts` + session guards |
| `tokenVersion` / session invalidation on role/status change | **VERIFIED** | `staff-admin.ts` |
| `PEACOCK_LEGACY_JWT_ALLOW=0` in E2E | **VERIFIED** | `playwright.config.ts` |
| MFA enrollment / step-up | **VERIFIED** | Phase 07 integration + staff routes |
| Account lockout in-app notify | **VERIFIED** (10) | `security.account.lockout` emit |
| Password reset completed notify | **VERIFIED** (10) | Transactional emit |
| Session revoke notify | **VERIFIED** (10) | POST revoke route |

## Authorization

| Control | Status |
|---------|--------|
| Admin API `requireAdminPermission` / `requireStaffPermission` | **VERIFIED** pattern |
| Notification recipient isolation | **VERIFIED** | Integration + E2E cross-account 404 |
| Entity redaction on notification read | **VERIFIED** | `inbox.ts` |
| Processor endpoint secret | **VERIFIED** | Bearer check; not in client bundles |
| CSV formula injection | **VERIFIED** | Unit tests (Phase 08) |

## Application hardening (sampled)

- Rate limits on public dining/enquiry endpoints — **present**.
- Upload sign/complete namespace validation — **present** (Phase 06).
- Production stack traces — **mapped** via `mapThrownError` (no full audit of every route).
- Dependency audit — **not run as gate** this pass; run `pnpm audit` before production.

## Gaps / owner decisions

- Mandatory MFA for all production accounts — **not auto-enabled** (by policy).
- CSP enforcing mode — **still report-only** per deploy doc.
- Full OWASP crawl of all admin routes — **PARTIAL** (risk-based sampling only).