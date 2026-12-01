# Admin Upgrade — Phase 03.1: CRM Stabilization Report

**Date:** 2026-12-01  
**Scope:** Data integrity, security, Guest Relations role, OpenAPI, pipeline pagination, tests  
**Public site:** Unchanged (protected paths not modified)

## 1. Executive summary

Phase 03.1 hardens the Guest Enquiry CRM without redesigning UI or admin modules. CRM mutations now run inside **MongoDB multi-document transactions** (replica set / Atlas). **Follow-up summary fields** follow a documented policy. **`GUEST_RELATIONS`** role is available (not auto-assigned to production accounts). Pipeline columns support **per-status load more**. **OpenAPI** documents all CRM admin routes and settings `version`. **Integration tests** run against isolated databases (`PEACOCK_RUN_INTEGRATION=1`).

## 2. Phase 03 baseline

Phase 03 delivered inbox, detail, follow-ups, reports, permissions, APIs, and bounded pipeline slices. Gaps: non-transactional activity writes, OWNER-only assignment list, missing OpenAPI, no DB integration tests, limited Playwright mutation coverage.

## 3. CRM transaction architecture

| Mechanism | Status |
|-----------|--------|
| `runInTransaction` + MongoDB sessions | **COMPLETED** |
| Enquiry update + activity + audit in one transaction | **COMPLETED** |
| Follow-up create/update + `nextFollowUpAt` recompute in transaction | **COMPLETED** |
| Standalone MongoDB (no replica set) | **BLOCKED** — mutations return **503** with explicit message |
| Transaction capability probe (`mongoSupportsMultiDocumentTransactions`) | **COMPLETED** |

**Deployment requirement:** Production and CI CRM write paths require a **replica set** (MongoDB Atlas satisfies this). Standalone `mongod` is not supported for CRM service mutations.

**Audit logs:** Written inside the same transaction as enquiry mutations and activities (no guest PII in audit summaries).

## 4. Follow-up consistency policy

| Rule | Behavior |
|------|----------|
| `crm.nextFollowUpAt` | Earliest **PENDING** `dueAt` for **open** enquiries |
| Multiple pending follow-ups | Sorted ascending; earliest wins |
| Closed enquiry (CONVERTED, LOST, CANCELLED, SPAM) | `nextFollowUpAt` set to **null**; follow-up rows **retained** |
| Create / patch follow-up | Recomputes summary inside transaction |
| Timezone | Storage **UTC**; Colombo day keys for display/tests in `follow-up-policy.ts` |

## 5. Updated permission matrix

| Permission | OWNER | GUEST_RELATIONS | EDITOR | REVIEW_MODERATOR |
|------------|-------|-----------------|--------|------------------|
| enquiries:read | ✓ | ✓ | — | — |
| enquiries:read-pii | ✓ | ✓ | — | — |
| enquiries:write | ✓ | ✓ | — | — |
| enquiries:notes | ✓ | ✓ | — | — |
| enquiries:follow-ups | ✓ | ✓ | — | — |
| enquiries:assign | ✓ | — | — | — |
| enquiries:reports | ✓ | — | — | — |
| enquiries:export | ✓ | — | — | — |

## 6. Guest Relations role policy

- **Identifier:** `GUEST_RELATIONS` (added to `ROLES` and NextAuth role allow-list).
- **Inbox model:** Shared enquiry inbox (not assigned-only).
- **No auto-provision:** Existing accounts unchanged; E2E may upsert via `E2E_GUEST_RELATIONS_EMAIL` / `E2E_GUEST_RELATIONS_PASSWORD` on **isolated e2e DB only**.
- **Owner approval required** before assigning to real staff.

## 7. Assignment eligibility

- **Assign API:** `enquiries:assign` (OWNER).
- **Candidates:** `ACTIVE` users whose role includes `enquiries:follow-ups` or `enquiries:assign` (OWNER + GUEST_RELATIONS).
- **Validation:** Rejects invalid ObjectIds, inactive users, ineligible roles.

## 8. PII and communication

- DTO redaction unchanged; search PII gated by `enquiries:read-pii`.
- Detail UI explains **public form does not collect email/phone**; links only when data or hotel handoff exists.
- **Log communication** remains explicit; no auto-status change on link open.

## 9. Pipeline improvements

- Per-column **loaded/total** counts, **Load more** via `GET /api/admin/enquiries/pipeline?status=&page=&limit=`.
- Inherits list filters from query string; dedupes client-side.
- Horizontal scroll region with snap columns.

## 10. OpenAPI

- Tag **Admin — Enquiries**; paths in `src/lib/openapi/enquiry-admin-paths.ts`.
- Settings **PUT/PATCH** document **version** and **409** conflict.
- Examples use synthetic data (no real guest PII).

## 11. Quality gates (this session)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| `pnpm test` | **34 passed**, **5 skipped** (integration suite gated off by default) |
| `pnpm test:integration` | **3 passed**, **2 skipped** (transaction-scenario tests skipped without replica set) |
| `pnpm build` | PASS |

## 12. Playwright

| Suite | Status |
|-------|--------|
| Phase 02.3 authenticated (27 routes) | **UNVERIFIED** this session (prior 27/27 on isolated e2e) |
| Phase 03.1 `admin-crm-workflows.spec.ts` | **NOT RUN** this session (added to authenticated project) |
| Full combined count | **UNVERIFIED** |

Run: `CI=1 PLAYWRIGHT_PORT=3001 pnpm test:e2e` on isolated e2e DB with credentials.

## 13. Responsive / public regression

| Area | Verification |
|------|----------------|
| CRM viewports 1440–393 | **UNVERIFIED** |
| Public path diff vs baseline | **UNVERIFIED** (no intentional edits under protected paths) |
| Public `POST /api/enquiry` | **UNVERIFIED** this session (contract unchanged in code review) |

## 14. Acceptance matrix (summary)

| # | Criterion | Implementation | Verification |
|---|-----------|----------------|--------------|
| 1 | Mutation/activity consistency | COMPLETED (transactions) | PARTIAL (2 tx tests skip on standalone) |
| 2 | Optimistic concurrency on DB | COMPLETED | COMPLETED (integration) |
| 3 | Follow-up summary consistency | COMPLETED | COMPLETED (integration + unit) |
| 4 | GUEST_RELATIONS role | COMPLETED | COMPLETED (unit nav) |
| 5 | No auto role changes | COMPLETED | COMPLETED |
| 6 | Assignment eligibility | COMPLETED | PARTIAL |
| 7–8 | PII / contact honesty | COMPLETED | PARTIAL |
| 9 | Pipeline load more | COMPLETED | PARTIAL (E2E not run) |
| 10 | OpenAPI CRM | COMPLETED | COMPLETED (code) |
| 11 | Report metrics | COMPLETED (Phase 03) | PARTIAL (no new calc tests) |
| 12 | Integration tests | COMPLETED | PARTIAL (3+2 skip) |
| 13–14 | Playwright CRM / roles | PARTIAL | UNVERIFIED |
| 15 | Prior admin regression | — | UNVERIFIED |
| 16–20 | Responsive, public, build | Mixed | See §12–13 |

## 15. Remaining blockers

1. **Standalone MongoDB:** CRM API mutations return 503 until replica set is available.
2. **Playwright:** Full suite + mutation flows not executed in this session.
3. **GUEST_RELATIONS E2E:** Optional credentials; separate auth storage not added (manual or future `auth-guest-relations.setup.ts`).

## 16. Phase 04 readiness

Operational CRM is **staging-ready on Atlas**. Before production Guest Relations rollout: run full Playwright on e2e, verify transactions on target cluster, owner-approved role assignment, optional outbox if standalone dev is required.

## 17. Key files

- `src/lib/db/transaction.ts`, `src/server/services/enquiry-crm.ts`
- `src/lib/enquiries/follow-up-sync.ts`, `follow-up-policy.ts`
- `src/lib/auth/roles.ts`
- `src/lib/openapi/enquiry-admin-paths.ts`
- `tests/integration/enquiry-crm.integration.test.ts`
- `tests/e2e/admin-crm-workflows.spec.ts`