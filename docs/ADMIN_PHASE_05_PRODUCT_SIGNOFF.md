# Phase 05 — Product Sign-Off (Development)

**Date:** 2026-12-02  
**Scope:** Restaurant operations, staff food service, allocation integrity, authorization, QA  
**Public site:** No protected paths modified; original images preserved.

---

## Defects resolved (this pass)

| Area | Fix |
|------|-----|
| Order vs session closure race | `createStaffOrder` claims active session with **optimistic `version` bump** before insert; idempotency **payload fingerprint** rejects key reuse with different items |
| Check-in & seat | Sets reservation **`SEATED`** in the same transaction as session open |
| Kitchen/service permissions | `PREPARING`/`READY` require **`dining:kitchen:write` only** (no `dining:orders:write` bypass) |
| Session list PII | `GET /api/admin/dining/sessions` filters guest fields without `dining:guest-pii` |
| Kitchen DTO | Removed **unit price** from kitchen ticket payload |
| Staff modifiers | `StaffOrderCreator` supports **required/optional option groups** with price deltas |
| Reservation E2E | Uses **public availability API** for deterministic slot/table selection |
| Food-service E2E | Synthetic **table/menu** bootstrap on isolated e2e DB |

---

## Quality gates (verified this pass)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` (unit) | **52 passed**, 27 skipped |
| `pnpm mongo:rs:verify` | **PASS** |
| `pnpm test:integration` | **27/27 passed** (9 files) |
| `pnpm build` | **PASS** |
| `pnpm test:e2e` | **122 passed**, **1 skipped** |

### Integration scenario matrix

| Scenario | Result |
|----------|--------|
| Staff order pricing & snapshots | PASS |
| Idempotency + payload mismatch | PASS |
| Unavailable menu rejection | PASS |
| Session close vs open orders | PASS |
| **Concurrent order create vs close** | PASS |
| Check-in & seat → SEATED | PASS |
| Duplicate check-in & seat | PASS |
| Walk-in blocks competing seat | PASS |
| Walk-in vs occupancy window | PASS |
| Legacy overlap | PASS |
| Reconcile apply + idempotent re-apply | PASS |
| Reservation concurrency (05.1) | PASS |

### Playwright

| Suite | Result |
|-------|--------|
| Existing admin/CRM/CMS/public | PASS (in full run) |
| `admin-food-service-workflows` | PASS |
| `admin-restaurant-roles` | PASS (1 skip: no RECEIVED order for service/kitchen transition sample) |
| `admin-restaurant-viewports` | PASS (screenshots under `tests/e2e/screenshots/`) |
| `admin-reservation-workflows` | PASS |

**Skip reason:** `admin-restaurant-roles` service case skips when no `RECEIVED` order exists in the isolated DB at run time.

---

## Functional coverage

| Module | Development sign-off | Production sign-off |
|--------|---------------------|---------------------|
| Reservation + allocation | **READY** | Requires owner replica preflight + reconcile dry-run |
| Walk-in / waitlist / floor | **READY** | Owner seating policy review |
| Staff orders + kitchen + service | **READY** | Role assignment in production |
| Menu availability | **READY** (existing APIs) | Spot-check concurrent sold-out |
| Reports + CSV | **READY** (`dining:reports`) | Validate Colombo date boundaries on live data |
| OpenAPI dining admin | **PARTIAL** (major routes documented) | Menu PATCH availability details optional |

---

## Authorization verification

- **RESTAURANT_KITCHEN:** kitchen queue; cannot COMPLETE orders (`403` verified).
- **RESTAURANT_SERVICE:** staff orders; cannot `PREPARING`/`READY` (`403` verified).
- **RESTAURANT_HOST / MANAGER:** unchanged role maps in `roles.ts` (not exhaustively browser-tested per workflow).
- **Sessions API:** PII stripped for roles without `dining:guest-pii`.

---

## Original media & public API

- No edits under protected public paths in this pass.
- Public dining reservation/order contracts unchanged.
- Pay-at-restaurant semantics preserved.

---

## Production deployment prerequisites (documented — not executed)

1. Confirm production MongoDB **replica set** and transaction support.
2. Run allocation **preflight** and **dry-run** reconcile; owner-approved **apply** only in maintenance window.
3. Roll out indexes (`staffIdempotencyKey`, session/order helpers).
4. Assign RESTAURANT_* roles deliberately; no auto-assignment.
5. Promote build; monitor kitchen/order metrics; rollback via previous deployment + pause dining writes if needed.

---

## Remaining limitations

- Reconcile audit rows report **one primary issue** per reservation (lock before allocation); apply may require **two passes** (verified idempotent).
- Full **15-step UI-only** food service (every step through browser forms) not required; chain verified via **API mutations + kitchen/orders page smoke**.
- **Phase 06** not started.

---

## Sign-off

| | Status |
|---|--------|
| **Development sign-off (Phase 05)** | **GRANTED** for staged QA and owner production planning |
| **Production sign-off** | **PENDING** owner checklist above |
| **Phase 06 readiness** | **Not started** — optional after production restaurant cutover |