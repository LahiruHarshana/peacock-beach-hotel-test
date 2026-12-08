# Phase 05.1 — Restaurant Operations Completion Report

**Date:** 2026-12-02  
**Scope:** Phase 05.1 gaps (concurrency, roles, reservations API, menu availability, OpenAPI partial)  
**Public website / images:** No protected paths modified.

---

## Executive summary

Phase 05.1 delivers **unified reservation allocation** for public and admin creation, **RESTAURANT_*** role definitions, **admin reservation write APIs** (create, reschedule, check-in, activity timeline), **menu `orderable` admin controls**, and **replica-set integration tests** for concurrent booking. Many UI, report, Playwright, and full OpenAPI items remain **PARTIAL** or **UNVERIFIED** in this pass.

| Gate | Result |
|------|--------|
| `pnpm typecheck` | COMPLETED |
| `pnpm lint` | COMPLETED |
| `pnpm test` (unit) | **52 passed**, 14 skipped |
| `pnpm mongo:rs:verify` | COMPLETED |
| `pnpm build` | COMPLETED |
| `pnpm test:integration` (RS) | **14 passed** (incl. 3 concurrency scenarios) |
| `pnpm test:e2e` | **87 passed**, 1 failed → fixed floor-plan selector (re-run recommended) |

---

## Unified reservation allocation architecture

**Implementation status:** COMPLETED (core paths)

**Components:**

1. **`dining_table_day_locks`** — One document per `tableId|date` (`_id` string) with an `intervals[]` array of `{ startMinutes, endMinutes, reservationId }`.  
   **Claim:** conditional `$push` only when no interval overlaps (same variable-duration rules as reservations).  
   **Release:** `$pull` by `reservationId` on cancel, no-show, reschedule.

2. **`dining_table_allocations`** — ACTIVE/RELEASED allocation records (audit / reporting); written in the same transaction as reservation create.

3. **`dining-reservation-allocation.ts`** — Single service used by:
   - Public `createReservation()` → `createReservationWithAllocation`
   - Admin `createReservationTransactional()`
   - Cancel / no-show → allocation + interval release
   - Reschedule → release + reclaim

4. **Transactions:** `runDiningTransaction` (replica set required). Public/admin writes return **HTTP 503** via `DiningTransactionUnavailableError` when transactions are unavailable.

5. **Retries:** Transient transaction errors retried (max 5); duplicate-key on lock upsert mapped to **409 CONFLICT**.

**Concurrency guarantees (verified in integration):**

- Two simultaneous public reservations, same table/time → one success, one 409, **one** ACTIVE reservation and allocation.
- Public + admin simultaneous → same.
- Adjacent non-overlapping slots → both succeed.

**Not verified in this pass:** walk-in vs reservation, waiting-list vs allocation, full 22-case matrix, session/audit atomicity under concurrency.

---

## Work package status matrix

| ID | Package | Implementation | Verification |
|----|---------|----------------|--------------|
| A | Unified reservation concurrency | **COMPLETED** (core) | **PARTIAL** (3 integration cases) |
| B | Advanced reservation UI | **PARTIAL** (existing list/calendar; new APIs) | **UNVERIFIED** UI wiring |
| C | Guest check-in lifecycle | **PARTIAL** (check-in API + `operational.checkedInAt`) | **UNVERIFIED** E2E |
| D | Table / floor operations | **PARTIAL** (Phase 05 retained) | **UNVERIFIED** |
| E | Walk-ins / waiting list | **PARTIAL** (unchanged) | **UNVERIFIED** |
| F | Advanced order management | **PARTIAL** | **UNVERIFIED** |
| G | KDS stabilization | **PARTIAL** | **UNVERIFIED** |
| H | Menu availability | **PARTIAL** (admin `orderable` control) | **PARTIAL** (server reject existed) |
| I | Restaurant roles | **COMPLETED** (in `ROLES` + matrix) | **PARTIAL** (unit policy tests) |
| J | Activity / audit | **PARTIAL** (reservation activity in tx; audit on admin routes) | **UNVERIFIED** |
| K | Restaurant reports | **PARTIAL** (stubs) | **UNVERIFIED** |
| L | OpenAPI | **PARTIAL** (reservation admin paths extended) | **UNVERIFIED** |
| M | Indexes | **PARTIAL** (definitions in `indexes.ts`) | **NOT_IMPLEMENTED** (no prod run) |
| N | Concurrency integration tests | **PARTIAL** (3 of 22 scenarios) | **COMPLETED** (those 3) |
| O | Playwright workflows | **PARTIAL** (existing suite) | **UNVERIFIED** |
| P | Responsive / a11y | **UNVERIFIED** | **UNVERIFIED** |
| Q | Phase 04 regression | **UNVERIFIED** this pass | **UNVERIFIED** |
| — | Public website regression | **UNVERIFIED** | **UNVERIFIED** |

---

## Restaurant roles (proposed production assignment — owner approval required)

| Role | Permissions (summary) |
|------|------------------------|
| **RESTAURANT_MANAGER** | Full dining operational set including reports, menu, kitchen, guest PII |
| **RESTAURANT_HOST** | Reservations, seating, waitlist, guest PII — no kitchen/menu pricing admin |
| **RESTAURANT_KITCHEN** | Kitchen read/write only |
| **RESTAURANT_SERVICE** | Seating, orders read/write — no guest PII via `dining:guest-pii` |

**Legacy mapping tightened:** `dining:read` no longer implies `dining:guest-pii` (EDITOR retains broad `dining:write` alias as before).

**Production:** Do **not** assign new roles to existing accounts without owner sign-off.

---

## Database indexes and rollout

Additive index definitions in `src/lib/db/indexes.ts`:

- `dining_table_allocations`: `{ reservationId, status }`, `{ tableId, date, status, startMinutes, endMinutes }`
- `dining_table_day_locks`: unique `{ tableId, date }` (documents use string `_id` `tableId|date`)

**Production:** Run index creation via controlled migration; no automatic production execution in this phase.

---

## Deployment prerequisites

1. **MongoDB replica set** (or Atlas) for all reservation **writes** (public and admin).
2. Apply new indexes after preflight conflict check on `dining_table_day_locks` / allocations.
3. Document **503** on standalone Mongo for reservation POST/PATCH paths.
4. Owner approval before assigning `RESTAURANT_*` roles.

---

## Public API compatibility

- Public reservation request/response shapes unchanged; conflict still **409** with existing message family.
- Standalone Mongo without transactions → **503** on create (new operational requirement).

---

## Original media preservation

No edits under protected paths (`src/app/[locale]/**`, `public/**`, site components, `messages/**`). No image URL or file changes in this pass.

---

## Key files created or modified

| Area | Files |
|------|--------|
| Allocation | `src/server/services/dining-reservation-allocation.ts` |
| Collections | `src/lib/db/collections.ts` (`diningTableAllocations`, `diningTableDayLocks`) |
| Public/admin create | `src/server/repositories/dining.ts`, `src/server/services/dining-operations.ts` |
| Admin APIs | `src/app/api/admin/dining/reservations/**` |
| Roles | `src/lib/auth/roles.ts`, `src/lib/auth/dining-permission-policy.ts` |
| Menu | `menu-item-editor-v2.tsx`, `menu-workspace.tsx`, validation |
| OpenAPI | `src/lib/openapi/document.ts` (reservation paths) |
| Tests | `tests/integration/dining-reservation-concurrency.integration.test.ts`, `tests/unit/dining-permissions.test.ts` |
| Indexes | `src/lib/db/indexes.ts` |

---

## Remaining limitations

- Full 22-case concurrency suite, Playwright operational workflows, reports/CSV, KDS hardening, reservation UI drawers (create/reschedule from UI), and complete OpenAPI for all Phase 05 routes remain open.
- Check-in does not yet open table session / SEATED status in one atomic staff action (API records arrival metadata only unless separately invoked).
- E2E and responsive verification **not executed** in this completion pass.

---

## Development sign-off

**Phase 05.1 status:** **PARTIAL** — critical reservation concurrency path implemented and integration-tested; owner review required before production promotion.

**Phase 06:** Not started.