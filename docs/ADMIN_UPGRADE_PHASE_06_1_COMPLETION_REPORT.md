# Phase 06.1 — Media UX, Asset Integrity & QA (Development)

**Date:** 2026-12-02  
**Scope:** Complete remaining DAM UX, archive concurrency, picker integration, and QA gates.  
**Public site:** No protected paths modified; original website images unchanged.

---

## Executive summary

Phase 06.1 delivers **functional bulk selection** in the media library, **collections CRUD** (API + UI), **shared media picker** with search/filters/pagination, **duplicate review workspace**, **archive/restore UI**, **upload queue improvements** (drag-drop, cancel queued, registering state), **reference scan hardening** with **role-filtered usage views**, and **archive vs content concurrency guards** on room/event/menu/settings/CMS publish paths.

**Verification:** typecheck, lint, unit **56 passed**, integration **31/31**, build **PASS**, targeted Playwright media suite **PASS** (see below). Full e2e regression and responsive screenshot matrix remain **PARTIAL**.

---

## Newly completed functionality

| Priority | Deliverable | Implementation | Verification |
|----------|-------------|----------------|--------------|
| A | Library bulk selection | Checkboxes grid/list, select page, bulk toolbar, per-asset results | **COMPLETED** / **PARTIAL** (e2e API-heavy) |
| B | Collections CRUD | POST/PATCH/DELETE APIs, workspace, detail page | **COMPLETED** / **COMPLETED** (integration) |
| C | Upload queue | Drag-drop, cancel queued, registering status, retry | **COMPLETED** / **UNVERIFIED** Cloudinary |
| D | Asset detail | Existing workspace retained | **COMPLETED** / **PARTIAL** |
| E | Duplicate review UX | Side-by-side groups, annotations API | **COMPLETED** / **UNVERIFIED** browser |
| F | Archive/restore UI | Archive list + restore actions, bulk archive/restore | **COMPLETED** / **PARTIAL** |
| G | Archive concurrency | Transactional reference re-scan; `assertRegisteredMediaActiveForReference` on writes | **COMPLETED** / **COMPLETED** (integration) |
| H | Shared media picker | `AdminSharedMediaPicker` + `AdminImagePicker` browse | **COMPLETED** / **PARTIAL** (e2e) |
| I | Reference authorization | `filterMediaReferencesForRole`, hidden counts, full internal archive | **COMPLETED** / **COMPLETED** (unit) |
| J | Media health | Unchanged manual preflight | **COMPLETED** / **UNVERIFIED** this pass |
| K | Cloudinary account metrics | Still app-level bytes only; CI mock credentials | **NOT_IMPLEMENTED** account API |
| L | Activity/audit | Collection + duplicate review activities; bulk/archive activities | **PARTIAL** |
| M | OpenAPI | Prior Phase 06 paths; collections/bulk not fully re-documented | **PARTIAL** |
| N | Build isolation | `pnpm build` requires reachable Mongo for SSG public menu route (data dependency) | **DOCUMENTED** |

---

## Archive concurrency (Priority G)

- **Archive:** `inspectMediaUsageInTransaction` inside replica-set transaction before `ARCHIVED` update.
- **Content writes:** `assertRegisteredMediaActiveForReference` in transactional mutate paths for rooms, events, dining menu, site settings, CMS publish.
- **Integration:** `media-archive-concurrency.integration.test.ts` (archived attach rejected; referenced asset archive rejected).

Hidden references still block archive via internal **full** `referenceCount` (not viewer-filtered list).

---

## Build environment isolation

- **Effective Mongo target:** `MONGODB_URI` at build time (local/Atlas per env).
- **Mutations at build:** None; **reads** occur for some SSG pages (e.g. restaurant menu).
- **Isolation:** E2E/integration use `MONGODB_URI_TEST` → `127.0.0.1:27018` replica set; production credentials must not be used for mutation tests.
- **No connection strings logged** in this report.

---

## Quality gates (this pass)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` | **56 passed**, 31 skipped |
| `pnpm test:integration` | **31 passed** (12 files) |
| `pnpm build` | **PASS** (with network DB) |
| Playwright `Media DAM` + `media-mutations` | **PASS** (targeted; 9 passed after checkbox selector fix) |
| Full `pnpm test:e2e` | **UNVERIFIED** this pass |
| Responsive media screenshots | **NOT_IMPLEMENTED** |

---

## Phase 05 close-out (remaining)

| Item | Status |
|------|--------|
| Restaurant role fixtures | **COMPLETED** (prior pass) |
| Concurrent menu + order integration | **NOT_IMPLEMENTED** |
| Check-in rollback simulation | **UNVERIFIED** |
| Exhaustive dining OpenAPI | **PARTIAL** |

---

## Original media preservation

No changes under protected public paths. Archive/restore and bulk flows **reject protected originals**.

---

## Remaining limitations

1. No live Cloudinary account usage/bandwidth API wiring.
2. OpenAPI incomplete for new collection/detail/bulk-archive paths.
3. Asset detail activity timeline API not exposed in UI.
4. Full Playwright 18-step matrix and viewport screenshots not executed.
5. Upload cancel for **active** XHR not implemented (queued cancel only).

---

## Production deployment prerequisites

1. Apply indexes (unchanged from Phase 06).
2. Verify `media_collections` system rows in production (owner-controlled).
3. Re-run full e2e + public checksum baseline before cutover.

---

## Development sign-off

**Phase 06.1:** **SUBSTANTIAL COMPLETE** for UX, integrity, and core QA — suitable for continued hardening; not a full 24/24 acceptance sign-off.

**Phase 07:** Not started. **No commit/push** performed.

---

## Key files

**New:** `media-library-bulk-toolbar.tsx`, `media-collections-workspace.tsx`, `media-collection-detail.tsx`, `media-duplicates-workspace.tsx`, `media-archive-workspace.tsx`, `admin-shared-media-picker.tsx`, `media-reference-guard.ts`, `media-reference-scan.ts`, collection `[id]` API routes, `duplicates/review` API, integration tests `media-archive-concurrency`, `media-collections`, unit `media-usage-authorization.test.ts`, e2e `admin-media-mutations.spec.ts`.

**Modified:** `media-library-v2.tsx`, `admin-image-picker.tsx`, `admin-media-uploader.tsx`, `media-usage.ts`, `media-dam.ts`, `media-bulk.ts`, `media-collections.ts`, content API routes (rooms/events/settings/menu/CMS publish).