# Phase 05.3 — Staff Food Service & Operational QA

**Date:** 2026-12-02  
**Prior reports:** `ADMIN_UPGRADE_PHASE_05_RESTAURANT_OPERATIONS_REPORT.md`, `ADMIN_UPGRADE_PHASE_05_1_COMPLETION_REPORT.md`, `ADMIN_UPGRADE_PHASE_05_2_FINAL_REPORT.md`

## Executive summary

Phase 05.3 delivers **staff order creation** (API + admin UI), **transactional kitchen/service status transitions**, **session closure policy** tied to open orders, **order detail + activity timeline**, **restaurant reports CSV export**, and expanded **OpenAPI** coverage for orders/kitchen/reports. Public website paths and original media were **not** modified.

| Gate | Result (this pass) |
|------|---------------------|
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` (unit) | **52 passed**, 20 skipped |
| `pnpm mongo:rs:verify` | **PASS** (`multiDocumentTransactions: true`) |
| `pnpm test:integration` | **20 passed** (6 files) |
| `pnpm build` | **PASS** |
| `pnpm test:e2e` | **88 passed**, **1 skipped** |

---

## Priority A — Staff order API — **COMPLETED**

- **`POST /api/admin/dining/orders`** — `staffCreateOrderSchema`, `dining:orders:write`, `createStaffOrder()`.
- Server-side **`priceOrderItems()`** (shared with public orders); rejects unavailable (`orderable === false`) items.
- Links **`tableSessionId`**, **`tableId`**, **`source: STAFF`**, **`createdBy`**, optional **`staffIdempotencyKey`** (sparse unique index).
- Persists **historical unit/line prices** on order lines.
- **Transactional** insert + dining activity + optional audit.
- **`GET /api/admin/dining/orders`** list; **`GET/PATCH /api/admin/dining/orders/[id]`** detail + `transitionKitchenOrderStatus()`.
- Kitchen vs service: kitchen steps require `dining:kitchen:write` or `dining:orders:write`; **COMPLETED** requires `dining:orders:write`.

**Verification:** `tests/integration/dining-staff-orders.integration.test.ts` (pricing, idempotency, unavailable item, closure policy).

**Partial:** Dedicated integration for **concurrent order create vs session close** and **order on already-closed session** not added (service logic rejects inactive session; concurrency relies on tx + session status check).

---

## Priority B — Staff order UI — **COMPLETED** (modifiers **PARTIAL**)

- **`StaffOrderCreator`** on `/admin/dining/orders` — active session picker, category/search, original menu images via Cloudinary/local paths, cart, notes, submit.
- **`GET /api/admin/dining/sessions`** allowed for `dining:orders:write` (not only seating manage).

**Partial:** Modifier/option-group picker not built in UI; server still enforces required options when configured.

---

## Priority C — Order detail & service workflow — **COMPLETED**

- Order drawer loads **`GET .../orders/[id]`** and **`GET .../orders/[id]/activities`**.
- Shows source, seating session, line prices, notes, **statusAt** timeline, activity list.
- Status control uses existing PATCH pipeline with valid transitions only.

---

## Priority D — Kitchen display — **COMPLETED** (existing workspace retained)

- Polling KDS unchanged functionally; uses PATCH order route with granular permissions.
- Kitchen DTOs from `getRestaurantOverview()` (no new PII surface this pass).

---

## Priority E–I — Seating, check-in, closure, menu, reports — **PARTIAL** (05.2 baseline retained)

| Topic | Status |
|-------|--------|
| Allocation / walk-in windows | **COMPLETED** in 05.2; not re-audited end-to-end this pass |
| `checkInAndSeatReservation` | **COMPLETED** in 05.2; integration **UNVERIFIED** this pass |
| Session closure vs open orders | **COMPLETED** — `closeTableSession` rejects RECEIVED/PREPARING/READY; verified in staff-order integration |
| Menu availability admin | **PARTIAL** — existing menu workspace/API from Phase 05; bulk availability **UNVERIFIED** |
| Restaurant reports | **COMPLETED** aggregates (05.2) + **CSV** via `GET /api/admin/dining/reports?format=csv` (manager write permission) |

---

## Priority J — Authorization & audit — **PARTIAL**

- New routes use **`requireDiningPermission`** / **`requireDiningAnyPermission`**.
- Activity + audit coordinated inside **`createStaffOrder`** and **`transitionKitchenOrderStatus`** transactions.
- Full RESTAURANT_* role Playwright matrix **NOT** expanded this pass (OWNER e2e seed only).

---

## Priority K — OpenAPI — **PARTIAL**

- Documented: staff **POST** orders, order **GET/PATCH**, order activities, kitchen **GET**, reports **GET** (+ CSV query).
- Sessions, walk-in, waitlist, floor-plan admin paths still **incomplete** in `document.ts`.

---

## Priority L — Legacy reconciliation tests — **PARTIAL**

- `dining-allocation-legacy.integration.test.ts`: overlap protection + **preflight audit** (apply/idempotency cases **not** executed in CI).

---

## Integration scenario matrix (this pass)

| Scenario | Result |
|----------|--------|
| Staff order + server pricing | **PASS** |
| Price snapshots on lines | **PASS** |
| Idempotency key | **PASS** |
| Unavailable item rejection | **PASS** |
| Session close with open orders | **PASS** (reject) |
| Session close after all orders terminal | **PASS** |
| Reservation concurrency (05.1) | **PASS** (existing file) |
| Sessions uniqueness | **PASS** (existing file) |
| Legacy overlap | **PASS** (existing file) |
| Concurrent order vs close | **NOT RUN** |
| Check-in & seat rollback | **NOT RUN** |
| Reconcile apply | **NOT RUN** |

**Totals:** integration **20/20 passed**.

---

## Playwright — **PARTIAL**

- Full suite: **88 passed**, **1 skipped** (reservation create slot skip pattern retained).
- **NOT** added: dedicated 15-step food-service mutation spec (staff order → kitchen → complete → close table).

---

## Responsive restaurant QA — **NOT RUN**

No new viewport screenshot capture in this pass.

---

## Public / media preservation — **VERIFIED (by policy)**

- No edits under protected public paths in this pass.
- Admin-only components use existing image URLs / Cloudinary helpers only.

---

## Key files (Phase 05.3 focus)

| Area | Path |
|------|------|
| Staff order service | `src/server/services/dining-operations.ts` |
| Pricing / orders repo | `src/server/repositories/dining.ts` |
| APIs | `src/app/api/admin/dining/orders/route.ts`, `[id]/route.ts`, `[id]/activities/route.ts`, `reports/route.ts`, `sessions/route.ts` |
| Validation | `src/lib/validation/dining.ts` (`staffCreateOrderSchema`) |
| UI | `src/components/admin-v2/modules/dining/staff-order-creator.tsx`, `orders-workspace.tsx`, `orders/page.tsx` |
| Auth | `src/lib/auth/dining-permissions.ts` (`requireDiningAnyPermission`) |
| Indexes | `src/lib/db/indexes.ts` |
| OpenAPI | `src/lib/openapi/document.ts` |
| Integration | `tests/integration/dining-staff-orders.integration.test.ts` |

---

## Deployment prerequisites (unchanged)

- MongoDB **replica set** for dining transactions.
- Run index migration in a controlled window (`staffIdempotencyKey`, `tableSessionId` + status).
- **Do not** run production allocation reconcile `apply` without owner sign-off.
- Assign RESTAURANT_* roles in production deliberately (no auto-assignment).

---

## Phase 05 development sign-off

| Area | Sign-off |
|------|----------|
| Staff order pipeline (table session → kitchen) | **READY** for staged QA |
| Reservation + allocation core | **READY** (05.1/05.2) |
| Full operational E2E + responsive matrix | **NOT READY** — follow-up recommended |
| Phase 06 | **NOT STARTED** |

---

## Phase 06 readiness

**Blocked** on completing full restaurant Playwright mutation suite, responsive evidence, and OpenAPI parity for all dining admin routes — not started.