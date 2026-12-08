# Phase 06 — Advanced Media Management & DAM (Development)

**Date:** 2026-12-02  
**Scope:** Extend Admin V2 Media Library into a Digital Asset Management workspace.  
**Public site:** Protected paths unchanged; no original website images modified, replaced, or deleted.

---

## Executive summary

Phase 06 **extends** the existing Cloudinary + MongoDB media stack with a multi-route media workspace (overview, library, website originals, collections, usage, duplicates, health, archive, reports), granular **`media:*` permissions**, DAM-oriented APIs, non-destructive archive/restore with reference checks, bulk metadata operations (API), asset detail workspace, and reporting/CSV export. Original website asset protection remains **fail-closed** for archive and destructive flows.

**Implementation status:** **PARTIAL** — core DAM navigation, metrics, APIs, permissions, archive safety, website originals view, and library extensions are in place; several acceptance items (full library bulk UI, upload queue manager, collection CRUD UI, duplicate review UX, media viewport Playwright, Cloudinary account usage, picker collection filters) remain **PARTIAL** or **NOT_IMPLEMENTED**.

**Verification status:** Typecheck, lint, unit tests, integration (28/28), build, and targeted Playwright (media workspace + restaurant roles) **passed** in the isolated development environment. Full-suite e2e and responsive media screenshots were **not re-run in this pass** (report as **UNVERIFIED** for full regression).

---

## Existing media architecture (inspection)

| Layer | Finding |
|-------|---------|
| Storage | MongoDB `media_assets`; signed Cloudinary uploads via `/api/admin/uploads/*` |
| Protection | `isProtected`, `isExistingWebsiteAsset`, registry in `existing-website-media-registry.ts`, 49 slot mappings |
| Usage | `inspectMediaUsage` across rooms, events, dining, CMS, settings, slot mappings |
| Admin UI | Legacy `MediaLibrary` with grid/list, drawer detail, signed uploader |
| Deletion | Restricted; test-namespace destroy only; protected assets blocked |

No competing DAM application or alternate storage path was introduced.

---

## Newly implemented functionality

### Navigation & workspace (`/admin/media/*`)

| Route | Purpose | Status |
|-------|---------|--------|
| `/admin/media/overview` | DB-derived metrics dashboard | **COMPLETED** |
| `/admin/media` | Extended library (pagination, filters, workspace links) | **PARTIAL** (selection/bulk UI incomplete) |
| `/admin/media/[id]` | Asset detail + metadata editor | **COMPLETED** |
| `/admin/media/website-assets` | 49 slot mappings + registry inventory | **COMPLETED** |
| `/admin/media/collections` | Collection listing (system seed) | **PARTIAL** (CRUD/assign UI limited) |
| `/admin/media/usage` | Reference lookup | **COMPLETED** |
| `/admin/media/duplicates` | Checksum duplicate groups (read-only) | **COMPLETED** |
| `/admin/media/health` | Read-only diagnostics + manual refresh | **COMPLETED** |
| `/admin/media/archive` | Archive eligibility guidance | **PARTIAL** (API-driven; limited UI actions) |
| `/admin/media/reports` | Metrics + CSV export | **COMPLETED** |

Secondary tabs via `media-workspace-nav.tsx` (sidebar entry remains **Media library**).

### Permissions

- Policy: `src/lib/auth/media-permission-policy.ts`, `requireMediaPermission` in `media-permissions.ts`
- Granular keys in `roles.ts` (OWNER full set; **EDITOR** `media:read` + `media:write` with aliases)
- Restaurant roles **denied** unrestricted media admin (unit tests)
- `GET /api/admin/media/usage` requires **`media:usage:read`**
- List media `GET /api/admin/media` uses **`media:read`**

### Collections & audit

- Collections: `media_collections` (+ system categories seed)
- Activity: `media_activities` for upload registration, metadata, archive, restore, bulk tags/collections
- Health snapshots: `media_health_checks`

### Archive safety

- Protected / existing website assets → **403** on archive
- Requires **complete** usage scan and **zero** references before archive (transactional activity + audit where applicable)
- **No** Cloudinary delete, **no** permanent deletion path added
- Integration test: `tests/integration/media-archive.integration.test.ts`

### Bulk operations (API)

- `POST /api/admin/media/bulk-actions` — add/remove tags, assign/remove collection (max 50, per-asset results)
- **No** bulk delete, **no** bulk replacement of website images

### Phase 05 regression close-out (this pass)

| Item | Status |
|------|--------|
| Deterministic RECEIVED order for restaurant role tests | **COMPLETED** (`tests/e2e/restaurant-fixtures.ts`, serial `admin-restaurant-roles.spec.ts`) |
| Kitchen/service API permission boundaries | **COMPLETED** (Playwright 11/11 in targeted run) |
| Concurrent menu availability + order creation integration | **NOT_IMPLEMENTED** (not added this pass) |
| Remaining dining OpenAPI paths | **PARTIAL** (expanded earlier; not exhaustively re-audited) |
| Check-in rollback simulation | **UNVERIFIED** |

---

## API inventory

| Method | Path | Permission (typical) |
|--------|------|----------------------|
| GET | `/api/admin/media/overview` | `media:read` |
| GET | `/api/admin/media` | `media:read` |
| GET/PATCH | `/api/admin/media/[id]` | `media:read` / `media:metadata:write` |
| POST | `/api/admin/media/[id]/archive` | `media:archive` |
| POST | `/api/admin/media/[id]/restore` | `media:restore` |
| GET | `/api/admin/media/collections` | `media:read` |
| GET | `/api/admin/media/duplicates` | `media:read` |
| GET/POST | `/api/admin/media/health` | `media:health:read` |
| GET | `/api/admin/media/usage` | `media:usage:read` |
| GET | `/api/admin/media/reports` | `media:reports` |
| POST | `/api/admin/media/bulk-actions` | `media:metadata:write` (+ collections manage for assign) |

Existing upload sign/complete and website slot APIs **preserved**.

OpenAPI: partial DAM paths merged into `src/lib/openapi/document.ts` (**PARTIAL** — not every route documented).

---

## Database models & indexes

**Additive fields** on `media_assets`: `displayName`, `tags`, `collectionIds`, `archiveStatus`, `version`, etc. (see `media-types.ts`).

**New collections:** `media_collections`, `media_activities`, `media_health_checks`.

**Indexes added** (apply in production via owner-controlled migration): `archiveStatus`, `checksum`, `collectionIds`, `tags`, collection `slug` unique, activity and health timestamps.

---

## Original website asset protection

| Control | Status |
|---------|--------|
| No edits under `src/app/[locale]/**`, `public/**`, site components | **COMPLETED** (no Phase 06 diffs in protected paths) |
| Registry + 49 mappings UI | **COMPLETED** |
| Archive/delete blocked for protected records | **COMPLETED** (server-side) |
| Public checksum / URL baseline re-verification | **UNVERIFIED** this pass |

---

## Quality gates (this pass)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` (unit) | **54 passed**, 28 skipped |
| `pnpm test:integration` | **28 passed** (10 files, incl. media archive) |
| `pnpm build` | **PASS** (with production Mongo available) |
| `pnpm mongo:rs:verify` | **BLOCKED** in sandbox EPERM; **PASS** when run locally with permissions |
| Playwright (targeted) | **11 passed** — `admin-media-workspace`, `admin-restaurant-roles` |
| Full `pnpm test:e2e` | **UNVERIFIED** this pass |

### External Cloudinary

Live upload/transform verification: **BLOCKED** in CI/e2e (`ci-test` credentials). Logic tested via mocks and registration paths; **do not** treat as production Cloudinary verification.

---

## Created files (representative)

- `src/lib/auth/media-permission-policy.ts`, `media-permissions.ts`
- `src/server/repositories/media-types.ts`, `media-collections.ts`, `media-activities.ts`
- `src/server/services/media-dam.ts`, `media-bulk.ts`
- `src/app/admin/(dashboard)/media/layout.tsx`, workspace pages, `[id]/page.tsx`
- `src/app/api/admin/media/overview`, `collections`, `duplicates`, `health`, `reports`, `bulk-actions`, `[id]/*`
- `src/components/admin-v2/modules/media/media-workspace-nav.tsx`, `media-asset-detail.tsx`
- `tests/integration/media-archive.integration.test.ts`
- `tests/unit/media-permissions.test.ts`
- `tests/e2e/admin-media-workspace.spec.ts`, `tests/e2e/restaurant-fixtures.ts`

## Modified files (representative)

- `src/server/repositories/media.ts`, `src/lib/db/indexes.ts`, `src/lib/auth/roles.ts`
- `src/components/admin-v2/modules/media/media-library-v2.tsx`
- `src/app/api/admin/media/usage/route.ts`, `route.ts` (list permission)
- `src/lib/openapi/document.ts`, `playwright.config.ts`
- `tests/e2e/admin-restaurant-roles.spec.ts`

---

## Acceptance matrix

| # | Criterion | Implementation | Verification |
|---|-----------|----------------|--------------|
| 1 | Advanced Media Overview | **COMPLETED** | **PARTIAL** (e2e API only) |
| 2 | Media Library grid/list | **COMPLETED** | **PARTIAL** |
| 3 | Server-side search/filters/pagination | **COMPLETED** | **UNVERIFIED** full filter matrix |
| 4 | Media Collections | **PARTIAL** | **PARTIAL** |
| 5 | Advanced multiple upload | **PARTIAL** (existing uploader) | **UNVERIFIED** |
| 6 | Asset Detail workspace | **COMPLETED** | **PARTIAL** |
| 7 | Editable metadata | **COMPLETED** | **PARTIAL** |
| 8 | Website Originals workspace | **COMPLETED** | **COMPLETED** (e2e) |
| 9 | Original protection | **COMPLETED** | **PARTIAL** (integration archive rejection) |
| 10 | Usage inspection | **COMPLETED** | **PARTIAL** |
| 11 | Reference permission enforcement | **PARTIAL** | **UNVERIFIED** role matrix |
| 12 | Duplicate detection | **COMPLETED** (checksum groups) | **PARTIAL** |
| 13 | Archival master preservation | **COMPLETED** (policy) | **UNVERIFIED** |
| 14 | Media Health | **COMPLETED** | **PARTIAL** |
| 15 | Archive & Restore | **COMPLETED** (API) | **PARTIAL** |
| 16 | Safe bulk operations | **PARTIAL** (API only) | **NOT_IMPLEMENTED** UI |
| 17 | Media Picker integration | **PARTIAL** | **UNVERIFIED** |
| 18 | Media Reports | **COMPLETED** | **PARTIAL** |
| 19 | Audit history | **PARTIAL** (`media_activities`) | **UNVERIFIED** |
| 20 | Media OpenAPI | **PARTIAL** | **PARTIAL** |
| 21 | Media authorization tests | **PARTIAL** | **COMPLETED** (unit + restaurant roles) |
| 22 | Replica-set integration tests | **COMPLETED** | **COMPLETED** |
| 23 | Playwright mutation workflows | **PARTIAL** | **PARTIAL** |
| 24 | Responsive media interfaces | **NOT_IMPLEMENTED** | **NOT_IMPLEMENTED** |
| 25 | Previous module regression | **UNVERIFIED** | **UNVERIFIED** |
| 26 | Public image preservation | **COMPLETED** (no changes) | **UNVERIFIED** baseline diff |
| 27 | Public API compatibility | **UNVERIFIED** | **UNVERIFIED** |
| 28 | typecheck/lint/test/build | **COMPLETED** | **COMPLETED** |
| 29 | Production prerequisites documented | **COMPLETED** (below) | — |
| 30 | Remaining limitations | **COMPLETED** (below) | — |

---

## Remaining limitations

1. No durable background health scheduler (manual refresh only).
2. No automatic duplicate merge/delete (by design).
3. No Cloudinary account billing/storage quota UI without live account API.
4. Library lacks in-grid bulk selection UX; bulk API exists.
5. Upload queue concurrency/cancel UI not fully built atop existing uploader.
6. Collection create/edit/assign UI incomplete.
7. Media picker collection/protection filters not fully extended.
8. Production index creation and role assignment remain **owner-controlled**.

---

## Production deployment prerequisites

1. Apply new MongoDB indexes on `media_assets`, `media_collections`, `media_activities`, `media_health_checks`.
2. Seed or verify `media_collections` system documents in production (non-destructive).
3. Confirm Cloudinary credentials and non-production upload namespace for staff training.
4. Assign granular `media:*` permissions to production roles deliberately (no auto-assignment).
5. Re-run full Playwright + public baseline checksum verification before cutover.

---

## Development sign-off

**Phase 06 development:** **PARTIAL COMPLETE** — suitable for continued hardening and UX completion; **not** a full product sign-off against all 30 acceptance criteria.

**Phase 07:** Not started (per scope).

**Commit/push:** Not performed (per instruction).

---

## Phase 07 readiness

DAM foundation (permissions, workspace routes, overview, health, duplicates API, archive policy, website originals) supports Phase 07 content workflows **provided** remaining picker/bulk/collection UX and full regression gates are closed in a follow-up pass.