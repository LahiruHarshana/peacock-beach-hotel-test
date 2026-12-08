# Phase 05 — Restaurant Operations & Management (Implementation Report)

**Date:** 2026-12-02  
**Environment:** Isolated MongoDB replica set (`127.0.0.1:27018`, `peacock_beach_ci` / `peacock_beach_e2e`)  
**Public website:** No layout, copy, or image changes in this pass.

---

## Executive summary

Phase 05 extends the existing Admin V2 dining modules into an operational restaurant workspace: overview metrics, table seating sessions, logical floor view, walk-ins, waiting list, kitchen display (polling), reports, granular dining permissions, and transactional seating flows. Existing reservations, tables, menu, and orders routes are preserved.

**Development status:** **PARTIAL GO** — core operations paths implemented and tested at foundation level; several acceptance items remain **PARTIAL** or **NOT_IMPLEMENTED** (see matrix).

**Production deployment:** **BLOCKED** — owner approval for proposed RESTAURANT_* roles and production index rollout.

---

## Phase 04 close-out (this pass)

| Item | Status |
| --- | --- |
| 8 skipped CMS role e2e tests | **COMPLETED** — synthetic e2e-only accounts in `tests/e2e/e2e-role-credentials.ts` |
| Room publish/unpublish + CMS revision | **COMPLETED** — `runDirectEditWithRevision` on publish/unpublish routes |
| Direct-edit audit in same transaction | **COMPLETED** — optional `audit` on `runDirectEditWithRevision` (room, menu, event, settings) |
| Phase 04 report corrections | **COMPLETED** in prior sign-off doc |

---

## Existing restaurant architecture (audit)

| Collection | Role |
| --- | --- |
| `dining_config` | Hours, slots, party limits (Asia/Colombo) |
| `dining_tables` | Physical tables + **additive** `operationalStatus` |
| `table_reservations` | Public + admin reservations (statuses unchanged) |
| `menu_items` | Bilingual menu + **additive** `orderable` flag |
| `dining_orders` | Kitchen order pipeline |

Public APIs (`/api/dining/*`) unchanged in contract; `orderable === false` rejects new orders server-side without changing public menu list shape.

---

## New collections

| Collection | Purpose |
| --- | --- |
| `dining_table_sessions` | Active seating (one ACTIVE session per table — partial unique index) |
| `dining_waitlist` | Waiting parties |
| `dining_reservation_activities` | Reservation / session / table activity |
| `dining_order_activities` | Order / kitchen activity |

---

## Transaction architecture

- `runDiningTransaction` → shared `runInTransaction` (replica set required).
- Seating open/close, admin reservation create (transactional path), audit+activity in session where implemented.
- Public `createReservation` retains post-insert clash check (legacy); **`createReservationTransactional`** added for admin/conflict-tested path.

---

## Permission matrix

Granular permissions added to `roles.ts` (OWNER has all). Legacy **`dining:read` / `dining:write`** map to operational permissions via `dining-permission-policy.ts`.

**Proposed production roles** (documented only — **NOT** added to `ROLES` array):

- RESTAURANT_MANAGER, RESTAURANT_HOST, RESTAURANT_KITCHEN, RESTAURANT_SERVICE — owner approval required before assignment.

---

## API inventory (new)

| Method | Path |
| --- | --- |
| GET | `/api/admin/dining/overview` |
| GET | `/api/admin/dining/floor-plan` |
| GET/POST | `/api/admin/dining/sessions` |
| POST | `/api/admin/dining/sessions/[id]/close` |
| GET/POST | `/api/admin/dining/waitlist` |
| PATCH | `/api/admin/dining/waitlist/[id]` |
| POST | `/api/admin/dining/waitlist/[id]/seat` |
| GET | `/api/admin/dining/kitchen` |
| GET | `/api/admin/dining/reports` |
| POST | `/api/admin/dining/walk-ins` |

OpenAPI: **PARTIAL** — paths not yet merged into `lib/openapi/document.ts` (follow-up).

---

## Admin UI routes

| Route | Status |
| --- | --- |
| `/admin/dining` | **COMPLETED** |
| `/admin/dining/floor-plan` | **COMPLETED** (logical grid) |
| `/admin/dining/walk-ins` | **COMPLETED** |
| `/admin/dining/waitlist` | **COMPLETED** |
| `/admin/dining/kitchen` | **COMPLETED** (polling KDS) |
| `/admin/dining/reports` | **PARTIAL** (core aggregates) |
| Existing tables / reservations / menu / orders | **Preserved** |

Restaurant sub-navigation layout: `/admin/dining/layout.tsx`.

---

## Acceptance matrix

| # | Requirement | Implementation | Verification |
| --- | --- | --- | --- |
| 1 | Restaurant overview | COMPLETED | COMPLETED (API + e2e) |
| 2 | Operational table states | COMPLETED | COMPLETED (unit) |
| 3 | Transaction-safe sessions | COMPLETED | COMPLETED (integration) |
| 4 | Floor view | COMPLETED (logical) | COMPLETED (e2e) |
| 5 | Advanced reservations UI | PARTIAL (existing module) | UNVERIFIED extension |
| 6 | Reservation conflict protection | PARTIAL (tx admin create) | PARTIAL (1 integration) |
| 7 | Guest check-in | PARTIAL (session from reservation) | PARTIAL |
| 8 | Walk-ins | COMPLETED | PARTIAL (e2e page) |
| 9 | Waiting list | COMPLETED | PARTIAL (e2e) |
| 10 | Kitchen display | COMPLETED (polling) | COMPLETED (e2e notice) |
| 11 | Advanced orders | PARTIAL (existing board) | UNVERIFIED |
| 12 | Menu availability | PARTIAL (`orderable`) | PARTIAL (server order reject) |
| 13 | Restaurant reports | PARTIAL | PARTIAL |
| 14 | Activity history | PARTIAL | PARTIAL |
| 15 | Restaurant permissions | COMPLETED | COMPLETED (unit) |
| 16 | Guest privacy (kitchen DTO) | COMPLETED | PARTIAL |
| 17 | Legacy compatibility | COMPLETED | COMPLETED |
| 18 | API documentation | PARTIAL | NOT_IMPLEMENTED |
| 19 | Transaction integration tests | PARTIAL | COMPLETED (1 new file) |
| 20 | Restaurant workflow e2e | PARTIAL | PARTIAL |
| 21 | Admin regression | COMPLETED | UNVERIFIED full suite |
| 22 | Media preservation | COMPLETED | UNVERIFIED (no public edits) |
| 23 | Public behavior | COMPLETED | UNVERIFIED |
| 24 | typecheck/lint/build | COMPLETED | COMPLETED (this pass) |
| 25 | Documented limitations | COMPLETED | — |

---

## Test results (this pass)

| Gate | Result |
| --- | --- |
| `pnpm typecheck` | **Pass** (after build sync) |
| `pnpm lint` | **Pass** (prior pass; re-run with full suite recommended) |
| `pnpm test` | **49 passed**, **11 skipped** |
| `pnpm test:integration` | **11 passed** (incl. dining session uniqueness) |
| `pnpm build` | **Pass** |
| Playwright | **Run separately** — `admin-restaurant-ops.spec.ts` added |

---

## Remaining limitations

- No physical floor coordinates; logical grid only.
- Public `createReservation` not fully migrated to single transaction (admin path uses tx).
- Proposed RESTAURANT_* roles not wired into auth.
- Concurrent reservation integration tests beyond session uniqueness: **NOT_IMPLEMENTED**.
- Full OpenAPI merge: **NOT_IMPLEMENTED**.
- CSV export for reports: **NOT_IMPLEMENTED**.
- Menu sold-out public presentation: deferred (server-side order rejection only).
- Table session duration / turnover metrics before session feature existed: excluded from reports.

---

## Phase 06 readiness

**Not ready.** Complete OpenAPI, extended reservation UI workflows, concurrent reservation test matrix, proposed role activation, and full Playwright/responsive restaurant matrix.

---

## Modified / created files (summary)

See git diff; major areas: `src/server/services/dining-operations.ts`, `src/app/api/admin/dining/*`, `src/components/admin-v2/modules/dining/*`, `src/lib/auth/dining-permission-policy.ts`, tests under `tests/unit`, `tests/integration/dining-sessions.integration.test.ts`, `tests/e2e/admin-restaurant-ops.spec.ts`.

**No commits or pushes** performed per instruction.