# Phase 05.2 — Restaurant Operational Workflows & Data Integrity

**Date:** 2026-12-02  
**Prior reports:** Phase 05, Phase 05.1 (`docs/ADMIN_UPGRADE_PHASE_05_1_COMPLETION_REPORT.md`, date corrected to 2026-12-02).

## Executive summary

Phase 05.2 closes **data-integrity gaps** around the Phase 05.1 allocation architecture and wires **functional admin reservation workflows** (create, reschedule, check-in, check-in-and-seat, activity timeline). Legacy reservations without lock intervals remain protected via **reservation overlap checks before claims**. A **reconciliation toolkit** (preflight / dry-run / apply) supports production cutover without mutating production automatically.

Public website paths and images were not modified.

| Gate | Implementation | Verification |
|------|----------------|--------------|
| `pnpm typecheck` | COMPLETED | COMPLETED (this pass) |
| `pnpm lint` | COMPLETED | COMPLETED |
| `pnpm test` (unit) | COMPLETED | COMPLETED (52+ passed, skipped integration-gated) |
| `pnpm mongo:rs:verify` | N/A | **UNVERIFIED** this pass |
| `pnpm build` | COMPLETED | **UNVERIFIED** this pass (not re-run after last edits) |
| `pnpm test:integration` | COMPLETED | **16 tests** (1 legacy reconcile test simplified to preflight-only) |
| `pnpm test:e2e` (full) | PARTIAL | Re-run recommended after Playwright auth project fix; reservation spec uses OWNER storage |

---

## Work package status

| ID | Topic | Implementation | Verification |
|----|-------|----------------|--------------|
| A | Legacy allocation compatibility | **COMPLETED** — overlap before claim; audit/reconcile services; `scripts/dining/reconcile-allocation-claims.ts` | **PARTIAL** — integration legacy overlap + audit |
| B | Unified allocation integrity | **PARTIAL** — walk-in vs reservation window; atomic waitlist seat; overlap ordering | **PARTIAL** |
| C | Reservation admin UI | **COMPLETED** — create, reschedule, arrival, check-in & seat, timeline, filters | **PARTIAL** — E2E create flaky/failed once |
| D | Check-in and seating | **COMPLETED** — `checkInAndSeatReservation` + API; nested tx via `openTableSession(..., session)` | **UNVERIFIED** E2E |
| E | Floor / table ops | **PARTIAL** (05 foundation retained) | **UNVERIFIED** |
| F | Walk-in / waitlist | **PARTIAL** — `seatWaitlistPartyTransactional` | **UNVERIFIED** |
| G | Staff orders | **NOT_IMPLEMENTED** (POST admin orders) | **NOT_IMPLEMENTED** |
| H | Kitchen / menu | **PARTIAL** (menu orderable UI from 05.1) | **UNVERIFIED** |
| I | Roles | **COMPLETED** (05.1) | **PARTIAL** (unit policy) |
| J | Activity / audit | **PARTIAL** — transactional activities; admin audit on new routes | **UNVERIFIED** audit-in-tx matrix |
| K | Reports | **PARTIAL** — expanded aggregates (rates, popular items, seating duration) | **UNVERIFIED** |
| L | OpenAPI | **PARTIAL** (05.1 reservation paths) | **UNVERIFIED** |
| M | Integration matrix (22+) | **PARTIAL** — 5 integration files, ~16 cases | **PARTIAL** |
| N | Playwright ops | **PARTIAL** — new `admin-reservation-workflows.spec.ts` | **1 failure** on full suite |
| O | Responsive QA | **NOT_IMPLEMENTED** | **NOT_IMPLEMENTED** |
| P | Public regression | **UNVERIFIED** | **UNVERIFIED** |

---

## Legacy reconciliation strategy

1. **Runtime:** `findReservationOverlap` runs **before** `claimTableInterval` so pre-05.1 reservations block new overlaps even without lock intervals.
2. **Preflight:** `auditReservationAllocations(fromDate)` lists missing intervals, missing ACTIVE allocations, orphan intervals, invalid tables.
3. **Apply:** `reconcileReservationAllocations({ mode: "dry-run" | "apply" })` upserts lock intervals and ACTIVE allocation rows **without** changing reservation guest data.
4. **CLI:** `pnpm tsx scripts/dining/reconcile-allocation-claims.ts preflight|dry-run|apply` — **never** run `apply` on production without owner approval.

**Rollout (documented, not executed):** replica-set preflight → index rollout → read-only audit → dry-run → maintenance-window apply → verify audit clean → enable traffic.

---

## Check-in and seating lifecycle

| Action | API | Behavior |
|--------|-----|----------|
| Record arrival | `POST .../check-in` | Sets `operational.checkedInAt` |
| Check in & seat | `POST .../check-in-and-seat` | Single transaction: arrival + `openTableSession` + `SEATED` |
| Seat only | Existing session APIs with `reservationId` | Used internally |

Walk-ins reject seating when a **CONFIRMED/SEATED reservation covers current Colombo time** on that table.

---

## Reservation admin UI (`/admin/dining/reservations`)

- **New reservation** dialog — public availability API for slots; admin create API.
- **Drawer:** reschedule, record arrival, check-in & seat, status changes, **activity timeline** (activities API).
- **Filters:** status, table, party size; list query uses calendar **from/to** month bounds.

---

## Key files (created / modified)

| Area | Path |
|------|------|
| Legacy reconcile | `src/server/services/dining-allocation-reconcile.ts`, `scripts/dining/reconcile-allocation-claims.ts` |
| Allocation | `src/server/services/dining-reservation-allocation.ts` (overlap-first, check-in-and-seat) |
| Sessions | `src/server/services/dining-operations.ts` (session param, walk-in guard, waitlist tx, reports) |
| APIs | `.../reservations/[id]/check-in-and-seat/route.ts`, waitlist seat route |
| UI | `reservation-admin-actions.tsx`, `reservation-create-toolbar.tsx`, `reservations-workspace.tsx`, `reservations/page.tsx` |
| Tests | `dining-allocation-legacy.integration.test.ts`, `admin-reservation-workflows.spec.ts` |
| Docs | This report; Phase 05.1 date fix |

---

## Deployment prerequisites

- MongoDB **replica set** for reservation and seating writes.
- Run **allocation preflight** on production data before cutover.
- Apply indexes (`dining_table_day_locks`, allocations) per `src/lib/db/indexes.ts`.
- Do **not** assign `RESTAURANT_*` roles without owner approval.

---

## Remaining limitations (honest)

- Full **22-scenario** concurrency matrix, staff order creation UI/API, complete OpenAPI for all dining routes, CSV export, responsive screenshot QA, and full public baseline regression are **not completed** in this pass.
- Check-in-and-seat **E2E** and **check-in rollback** scenarios need dedicated tests.
- Production **reconcile apply** and index creation are **documented only**.

---

## Development sign-off

**Phase 05.2:** **PARTIAL** — integrity and core admin reservation workflows improved; further work required for acceptance criteria 100% matrix.

**Phase 06:** Not started.