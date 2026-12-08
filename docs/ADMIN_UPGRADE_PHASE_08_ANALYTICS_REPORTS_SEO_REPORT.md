# ADMIN UPGRADE — PHASE 08: ANALYTICS, REPORTS & SEO

**Date:** 2026-12-02  
**Status:** Phase 08.1 verification **largely complete** — see `docs/ADMIN_PHASE_08_PRODUCT_SIGNOFF.md` for gate results.

## Executive summary

Phase 08 introduces a centralized **Analytics & SEO** workspace inside Admin V2, backed by existing MongoDB collections and report services (CRM enquiries, dining operations, DAM media, CMS content, staff security events). Website analytics and Google Search Console remain **readiness-only** unless environment variables indicate a provider — no synthetic traffic or rankings.

Phase **07 security close-out** extends **step-up authentication** to OWNER role changes, privileged deactivation, administrator password reset, privileged session revocation, and MFA disable (with existing MFA crypto production key rules unchanged).

Protected public website paths and original media were **not modified**.

---

## Implementation status matrix

| Deliverable | Implementation | Runtime verification |
|-------------|----------------|----------------------|
| Executive analytics dashboard | COMPLETED | UNVERIFIED (E2E not run in this session) |
| Shared metric registry | PARTIAL (core metrics) | COMPLETED (unit) |
| Date-range filtering (Colombo) | COMPLETED | COMPLETED (unit) |
| Previous-period comparison | COMPLETED (API/query) | PARTIAL (UI compare toggle not added) |
| Enquiry analytics | COMPLETED (reuses `loadEnquiryReports`) | UNVERIFIED |
| Restaurant analytics | COMPLETED (reuses `getRestaurantReports`) | UNVERIFIED |
| Content analytics | COMPLETED | UNVERIFIED |
| Media analytics | COMPLETED (reuses `getMediaOverviewMetrics`) | UNVERIFIED |
| Security analytics | COMPLETED | UNVERIFIED |
| Website analytics integration | NOT_CONFIGURED state | COMPLETED (logic) |
| Report center + CSV export | COMPLETED | UNVERIFIED |
| SEO overview / inventory / audit | COMPLETED (read-only) | UNVERIFIED |
| Search Console integration | NOT_CONFIGURED state | COMPLETED (logic) |
| SEO metadata draft editing | NOT_IMPLEMENTED (use existing CMS workflows) | — |
| Chart library time-series UI | PARTIAL (stat cards + tables; no new chart dependency) | — |
| Phase 05/06 regression close-out | PARTIAL | BLOCKED (not re-run full gates here) |
| Phase 07 step-up close-out | COMPLETED (core routes) | PARTIAL (single-session revoke step-up pending) |
| OpenAPI | COMPLETED (`analytics-admin-paths.ts`) | COMPLETED |
| Playwright analytics flows | PARTIAL (`admin-analytics.spec.ts` added) | UNVERIFIED |
| Responsive screenshots | NOT_IMPLEMENTED | — |

---

## Phase 07 security close-out

| Control | Status |
|---------|--------|
| Step-up: OWNER assign/demote | COMPLETED — `PUT /api/admin/staff/[id]/role` |
| Step-up: privileged deactivation | COMPLETED — `POST .../deactivate` |
| Step-up: admin password reset | COMPLETED — `POST .../password-reset` |
| Step-up: revoke all sessions (privileged target) | COMPLETED — `POST .../revoke-sessions` |
| Step-up: MFA disable | COMPLETED — `POST /api/admin/account/mfa/disable` |
| Step-up: single session revoke (privileged) | PARTIAL — route unchanged |
| `STAFF_MFA_ENCRYPTION_KEY` in production | COMPLETED (existing `mfa-crypto.ts`) |
| `PEACOCK_LEGACY_JWT_ALLOW=0` default | COMPLETED (unchanged) |
| Recovery code regen step-up | PARTIAL — enrollment confirm still OTP-only |

---

## Architecture

- `src/lib/analytics/` — date ranges, query parsing, metric registry  
- `src/lib/auth/analytics-permissions.ts` — module + underlying permission enforcement  
- `src/server/services/analytics/` — executive overview, content, security, report export, catalog  
- `src/server/services/seo-admin.ts` — SEO overview, page inventory, technical audit, provider readiness  
- Admin UI: `/admin/analytics/*`, `/admin/reports`, `/admin/seo/*`  
- APIs: `/api/admin/analytics/*`, `/api/admin/reports/*`, `/api/admin/seo/*`

Existing module report pages (`/admin/enquiries/reports`, `/admin/dining/reports`, `/admin/media/reports`) are **preserved**.

---

## Permission matrix (new)

| Permission | OWNER | EDITOR | RESTAURANT_MANAGER |
|------------|-------|--------|-------------------|
| analytics:executive | ✓ | — | — |
| analytics:enquiries | ✓ | — | — |
| analytics:restaurant | ✓ | — | ✓ |
| analytics:content | ✓ | ✓ | — |
| analytics:media | ✓ | ✓ | — |
| analytics:website | ✓ | — | — |
| analytics:security | ✓ | — | — |
| reports:export | ✓ | — | ✓ |
| seo:read / seo:audit | ✓ | ✓ | — |

GUEST_RELATIONS retains **no** executive analytics or CRM export expansion.

---

## Quality gates (this session)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm typecheck` | PASS | |
| `pnpm lint` | PASS | |
| `pnpm test` | PASS | See latest run output for exact pass/skip counts |
| `pnpm build` | FAIL | Sandbox blocked MongoDB SRV during static generation (environment, not Phase 08 regression) |
| `pnpm media:verify-slots` | BLOCKED | Sandbox `tsx` IPC error |
| `pnpm mongo:rs:verify` | NOT RUN | |
| Full Playwright | NOT RUN | |

---

## Public website & media

- No edits under `src/app/[locale]/**`, `public/**`, or protected media paths.
- No automatic indexing or tracking scripts added.
- Permanent media deletion remains disabled.

---

## Limitations & Phase 09

- No first-party `PAGE_VIEW` ingestion pipeline activated.
- No live Search Console or GA API queries — configuration detection only.
- PDF scheduled reports not implemented.
- SEO admin does not edit code-managed public metadata bindings.
- **Phase 09 notifications not started.**

---

## Production prerequisites

1. Set `STAFF_MFA_ENCRYPTION_KEY` (32-byte base64) before MFA in production.  
2. Keep `PEACOCK_LEGACY_JWT_ALLOW=0` until owner cutover.  
3. Configure website analytics / Search Console only after owner privacy approval.  
4. Run full CI gates (`test:integration`, `test:e2e`, `media:verify-slots`) on a machine with test MongoDB RS.

---

## Development sign-off

Phase 08 **implementation** is suitable for owner review and gated QA. Several acceptance items remain **PARTIAL** or **UNVERIFIED** until integration/E2E and build run against the test replica set without production MongoDB.