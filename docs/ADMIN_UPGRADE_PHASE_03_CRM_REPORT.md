# Admin Upgrade — Phase 03: Guest Enquiry CRM

**Date:** 2026-12-01  
**Scope:** Guest Enquiry CRM inside Peacock Admin V2  
**Public site:** Protected (no changes under `src/app/[locale]/**`, public components, or `POST /api/enquiry` contract)

## 1. Executive summary

Phase 03 adds a permission-aware **Guest Enquiry CRM** on top of existing `room_enquiries` data: inbox, pipeline, detail workspace, follow-ups, reports, dashboard widgets, and admin APIs with optimistic concurrency, audit, and activity history. **OWNER** holds all `enquiries:*` permissions by default; **EDITOR** and **REVIEW_MODERATOR** have no CRM access until a guest-relations role is introduced.

## 2. Phase 02 baseline

| Item | Status |
|------|--------|
| Admin V2 design system & modules 02.2–02.3 | COMPLETED |
| Settings `version` concurrency | COMPLETED |
| Authenticated Playwright (02.3) | COMPLETED (27/27, isolated E2E DB) |
| Phase 02.3 doc contradictions on auth skip | COMPLETED (cleaned in 02.3 + this phase) |

## 3. CRM architecture

- **Data:** additive `crm` object on `room_enquiries`; new collections `enquiry_notes`, `enquiry_activities`, `enquiry_follow_ups`
- **Server:** repositories + `enquiry-crm` service (mutations, audit, activities)
- **Admin UI:** `src/components/admin-v2/modules/enquiries/*`
- **Navigation:** Guest relations group (`inbox`, `alarm-clock`, `bar-chart-3` icons)

```mermaid
erDiagram
  room_enquiries ||--o{ enquiry_notes : has
  room_enquiries ||--o{ enquiry_activities : has
  room_enquiries ||--o{ enquiry_follow_ups : has
  users ||--o{ room_enquiries : assigns
```

## 4. Database schema (additive)

**`room_enquiries.crm`:** `status`, `priority`, `assignedStaffId`, `assignedAt`, `lastContactedAt`, `nextFollowUpAt`, `closedAt`, `closureReason`, `convertedAt`, `externalBookingReference`, `version`, `updatedAt`

**`enquiry_notes`:** `enquiryId`, `authorId`, `content`, `createdAt` (append-only)

**`enquiry_activities`:** `enquiryId`, `actorId`, `action`, `previousStatus`, `newStatus`, `metadata` (allow-list), `createdAt`

**`enquiry_follow_ups`:** `enquiryId`, `assignedStaffId`, `createdBy`, `title`, `description`, `dueAt`, `status`, `completedAt`, `completedBy`, `version`, timestamps

New public submissions receive `crm.status: NEW` with `version: 1`. Legacy rows without `crm` normalize to **UNCLASSIFIED** at read time.

## 5. Legacy compatibility

| Case | Behavior |
|------|----------|
| No `crm` field | Readable; DTO shows UNCLASSIFIED |
| No `version` | Treated as version `1` for compare-and-set |
| Historical rows | Not auto-counted as “NEW”; staff triage explicitly |

## 6. Status transition matrix

Implemented in `src/lib/enquiries/transitions.ts` (server validates on `POST .../status`). Closure reason required for LOST, CANCELLED, SPAM. CONVERTED is operational confirmation only (optional `externalBookingReference`).

## 7. Permission matrix (initial)

| Permission | OWNER | EDITOR | REVIEW_MODERATOR |
|------------|-------|--------|-------------------|
| enquiries:read | ✓ | — | — |
| enquiries:read-pii | ✓ | — | — |
| enquiries:write | ✓ | — | — |
| enquiries:assign | ✓ | — | — |
| enquiries:notes | ✓ | — | — |
| enquiries:follow-ups | ✓ | — | — |
| enquiries:reports | ✓ | — | — |
| enquiries:export | ✓ | — | — |

## 8. Routes

| Route | Purpose |
|-------|---------|
| `/admin/enquiries` | Inbox + pipeline |
| `/admin/enquiries/[id]` | Detail CRM workspace |
| `/admin/enquiries/follow-ups` | Global follow-ups |
| `/admin/enquiries/reports` | Operational reports |

## 9. API inventory

| Method | Path |
|--------|------|
| GET | `/api/admin/enquiries` |
| GET | `/api/admin/enquiries/pipeline` |
| GET | `/api/admin/enquiries/staff` |
| GET/PATCH | `/api/admin/enquiries/[id]` |
| POST | `/api/admin/enquiries/[id]/status` |
| PUT | `/api/admin/enquiries/[id]/assignment` |
| GET/POST | `/api/admin/enquiries/[id]/notes` |
| GET | `/api/admin/enquiries/[id]/activities` |
| POST | `/api/admin/enquiries/[id]/communication` |
| GET/POST | `/api/admin/enquiries/[id]/follow-ups` |
| GET | `/api/admin/enquiries/follow-ups` |
| PATCH | `/api/admin/enquiries/follow-ups/[id]` |
| GET | `/api/admin/enquiries/reports` (`?format=csv` with export permission) |

Public `POST /api/enquiry` unchanged.

## 10. Quality gates (this session)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| `pnpm test` | PASS (28 unit tests) |
| `pnpm build` | PASS |

## 11. Automated tests

| Suite | Status | Notes |
|-------|--------|-------|
| Unit (`enquiry-crm.test.ts` + existing) | COMPLETED | 28 passed |
| DB integration (mutations) | PARTIAL (Phase 03.1) | `pnpm test:integration` on isolated DB |
| Playwright CRM mutations | PARTIAL | Route smoke added for 3 CRM pages |
| Playwright full suite re-run | UNVERIFIED | Not executed in this session (prior 27/27 + new routes) |
| Responsive 1440–393 CRM | UNVERIFIED | |
| Public visual regression | UNVERIFIED | Protected paths not modified |

## 12. Known limitations

- **Assignable staff:** OWNER accounts only (no guest-relations role editor).
- **Pipeline:** bounded slice per column (15); drag-and-drop not implemented.
- **OpenAPI:** admin enquiry paths not yet documented in `document.ts`.
- **Transactions:** Phase 03.1 uses MongoDB multi-document transactions; requires replica set (see Phase 03.1 report).
- **GUEST_RELATIONS role:** added in Phase 03.1 (see Phase 03.1 report).
- **Email/phone on enquiries:** only if present on stored documents; public form does not collect them today.

## 13. Acceptance matrix (summary)

| # | Criterion | Implementation | Verification |
|---|-----------|----------------|--------------|
| 1–4 | Data preservation, legacy, permissions, PII | COMPLETED | PARTIAL (unit + manual) |
| 5–9 | Inbox, filters, pipeline, detail, status | COMPLETED | PARTIAL (smoke E2E) |
| 10–18 | Priority, assign, notes, timeline, comms, follow-ups, reports, dashboard | COMPLETED | PARTIAL |
| 19–21 | Concurrency, other admin modules | COMPLETED | PARTIAL |
| 22–24 | Public paths & API contract | COMPLETED | UNVERIFIED visual |
| 25 | typecheck/lint/test/build | COMPLETED | COMPLETED |
| 26 | Authenticated E2E | PARTIAL | UNVERIFIED this run |
| 27 | Honest limits | COMPLETED | COMPLETED |

## 14. Deployment

Run index creation in target environments (`ensureDatabaseIndexes` extended for CRM collections). No production data migration or destructive scripts included.

## 15. Phase 04 readiness

**Ready for:** dedicated guest-relations role, OpenAPI completion, integration tests, Playwright mutation flows, pipeline drag-and-drop (optional), retention policies.

**Files:** see git diff — core areas `src/lib/enquiries/**`, `src/server/repositories/room-enquiries.ts`, `src/server/repositories/enquiry-*.ts`, `src/app/api/admin/enquiries/**`, `src/app/admin/(dashboard)/enquiries/**`, `src/components/admin-v2/modules/enquiries/**`.