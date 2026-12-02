# Admin Upgrade — Phase 04.1: Advanced CMS & Original Media Verification

**Date:** 2026-12-02  
**Scope:** Complete remaining Phase 04 CMS work; preserve all approved public photography; no production import; no Phase 05.

## Executive summary

Phase 04.1 finishes the Website Content Studio workflow surfaces (drafts, publishing, translations, revisions), reconciles website media registration on staging, hardens archival JPG/WebP handling, documents CMS APIs in OpenAPI, and records verification evidence. **Public rendering and image URLs are unchanged.** Hardcoded `src/lib/content/*` modules remain the live authority for displayed photography.

| Workstream | Implementation | Verified |
| --- | --- | --- |
| Original image preservation | Complete | Yes (inventory + slot verify + git evidence) |
| Staging Cloudinary/Mongo import | Complete | Yes (idempotent apply on staging) |
| Media reconciliation table | Complete | Yes (`data/media-reconciliation-table.json`) |
| 49 slot mappings | Complete | Yes (0 issues) |
| Content Studio `/admin/content` | Complete | Partial (UI; manual QA) |
| Draft management APIs + list UI | Complete | Partial |
| Draft editor / live-vs-draft UI | APIs only | Not verified in browser |
| Preview API | Complete | Not e2e-tested |
| Translation Center | Read-only gaps API + page | Verified against DB fields only |
| Publishing Center | Workflow APIs + UI | Partial |
| Revisions + restore-as-draft | Complete | Partial |
| Transactional publish | Complete | Integration: 3 passed, 2 skipped (replica set) |
| CMS permissions | Complete | Unit tests |
| OpenAPI CMS paths | Complete | Merged in `document.ts` |
| Production read-only audit | Script ready | **Blocked** (owner flag + creds) |
| Production import | Documented | Not executed |
| Playwright / visual matrix | Specs exist | **Failed** (browsers not installed) |
| `pnpm typecheck` | CMS TS fixed | **Fails** on unrelated `peacock-app/` |

## 1. Original image preservation

- **51** files under `public/**`, **45** raster images, **0** videos (see Phase 04 report §2).
- No public routes, `messages/*`, or site components were modified for CMS preview.
- CMS shows **local `previewPath`** per entity; it does not auto-switch public `<Image>` sources to Cloudinary.
- Slot verification: `pnpm media:verify-slots` → **49 slots, 0 issues** (`data/media-slot-verification.json`, 2026-12-02).

## 2. `correct.jpeg` verification

| Evidence | Detail |
| --- | --- |
| Commit `4778052` (2026-12-02, LahiruHarshana) | `site-images.thatchedLounge` → `/images/correct.jpeg` |
| Commit `7cff3f6` (2026-12-02, LahiruHarshana) | `home-photos.lounge` → `/images/correct.jpeg` |

**Conclusion:** User-authorized correction, **not** an unauthorized CMS substitution. **Preserved** in code and registered on staging Cloudinary as `peacock-test/website/general/correct` with slots `home-photos.lounge` and `site-images.thatchedLounge` (one asset, two slots).

## 3. Cloudinary vs MongoDB reconciliation

**Staging evidence (from executed import):** first apply 40 reuse + 1 upload; second apply 0 uploads, 41 reuse operations, 40 protected Mongo rows, 49 slot mappings.

**Development DB snapshot (2026-12-02, `pnpm media:reconcile`):**

| Metric | Count |
| --- | ---: |
| Importable images | 40 |
| Protected `media_assets` | 40 |
| Unique Cloudinary public IDs | 40 |
| Slot mappings | 49 |
| Archival JPEG twins skipped | 5 |
| Missing Mongo for importable set | 0 |

**41 vs 40 explanation (staging apply):** second-apply “41 reuse” counts per-file probe/apply attempts; **unique** public IDs and Mongo rows align at **40** importable rasters. **Four/five** archival JPEG masters are excluded from import. **`correct.jpeg`** maps to **one** Cloudinary/Mongo asset and **two** slot keys — slot count (49) intentionally exceeds unique asset count.

Per-asset table: `data/media-reconciliation-table.json` (columns: path, checksum, Cloudinary public ID, Mongo ID, protection, slots, registration, verification).

## 4. Archival JPEG / WebP identity

- Live site reference: `/p-images/DSC08285-Edit-1.webp` (WebP).
- Archival master: `/p-images/DSC08285-Edit (1).JPG` — skipped on import via improved `isArchivalJpegTwin` (compares **proposed public ID** against WebP sibling, not filename alone).
- Optional distinct ID: `proposedWebsiteImportPublicId(..., { archivalMaster: true })` → `…-archival-master` suffix.
- Tests: `tests/unit/archival-jpeg-twin.test.ts` — **pass**.

## 5. CMS modules

### Website Content Studio

- Route: `/admin/content` with tabs: Studio, Drafts, Publishing, Translations, Revisions.
- Sections: homepage, about, rooms, restaurant, events, reviews, contact, footer, settings, repository media (permission-filtered).
- Entities expose: original preview path, Cloudinary reference when registered, rendering authority (`hardcoded` vs `database`), protected flag, display order, content relationship.

### Draft management

- List with status filter and search (`ContentDraftsWorkspace`).
- Create from live (`POST /api/admin/content/drafts`) — does not mutate public content.
- Patch with optimistic concurrency (`version` → HTTP 409).
- Editing an **APPROVED** draft resets status to **DRAFT** (re-approval required).

### Content preview

- `GET /api/admin/content/preview/[id]` — authenticated; compares live vs draft media fields; not exposed on public routes.

### Translation Center

- `GET /api/admin/content/translations` — EN/RU completeness for **database-managed** fields only.
- **Does not** read or write `messages/en.json` / `messages/ru.json`.

### Publishing Center

- Statuses: `DRAFT`, `IN_REVIEW`, `CHANGES_REQUESTED`, `APPROVED`, `PUBLISHED`, `ARCHIVED`.
- Actions: submit, request changes, approve (`content:approve`), publish (`content:publish`, transactional), archive.
- Publish validates approved version vs current draft version (409 if stale).

### Revision history

- Immutable snapshots on publish; list by `entityKey`; restore creates a **new private draft** only.

### Transactional publishing

- `runCmsTransaction` → Mongo `withTransaction`; HTTP 503 mapping when replica set unavailable.
- Fixed TypeScript: session passed as `ClientSession` (not `session.session`).

## 6. Permissions

| Permission | OWNER | EDITOR | Others |
| --- | --- | --- | --- |
| `content:read` | ✓ | ✓ | — |
| `content:write` | ✓ | ✓ | — |
| `content:approve` | ✓ | — | — |
| `content:publish` | ✓ | — | — |

Entity-scoped checks via `assertEntityAccess` (e.g. website settings restricted). Unit: `tests/unit/cms-permissions.test.ts`.

## 7. Media protection

- Permanent Cloudinary delete remains disabled when references exist (existing policy).
- Protected staging assets: **40** records with `isExistingWebsiteAsset` / protection flags.
- Reference sources: hardcoded modules, slot mappings, drafts, revisions, dynamic audit script.

## 8. OpenAPI

- Added `src/lib/openapi/content-admin-paths.ts` and merged into `src/lib/openapi/document.ts` (`/api/openapi`).
- Documents drafts, workflow, preview, revisions, translations, media slots; notes 409/503 semantics on publish/patch.

## 9. Automated tests & gates (2026-12-02)

| Gate | Result |
| --- | --- |
| `pnpm test` | **41 passed**, 5 skipped |
| `pnpm test:integration` (`PEACOCK_RUN_INTEGRATION=1`) | **3 passed**, 2 skipped |
| `pnpm lint` | **Pass** |
| `pnpm build` | **Pass** |
| `pnpm typecheck` | **Fail** — `peacock-app/src/app/layout.tsx` (`LayoutProps`); pre-existing; not Phase 04.1 |
| `pnpm test:e2e` | **18 failed** — Playwright browsers not installed (`pnpm exec playwright install`); dev server/credentials |

## 10. Public website visual regression

- **Not verified** in this session: no before baseline; Playwright viewport matrix did not run successfully.
- Existing spec `tests/e2e/public-media-paths.spec.ts` asserts local hero path when browsers are available.

## 11. Production read-only audit

**Not executed** — requires explicit owner authorization:

```bash
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
pnpm media:audit-production-readonly
```

Read-only: no uploads, no Mongo writes.

## 12. Production import prerequisites

Before `PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1` apply:

1. Verified `.env.production.local` (Mongo + Cloudinary namespace).
2. Staging idempotency re-run documented.
3. Reconciliation table with zero `missingMongo` on target manifest.
4. Production read-only audit output reviewed.
5. **Explicit owner approval.**

Command (unchanged, additive only):

```bash
PEACOCK_MEDIA_IMPORT_APPLY=1 \
PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 \
PEACOCK_ENV_FILE=.env.production.local \
PEACOCK_MEDIA_IMPORT_TARGET=production \
pnpm media:import-existing:apply
```

## 13. Remaining limitations

1. **Draft detail UI** — no full field editor or side-by-side live comparison in admin UI (APIs exist).
2. **Publish to live** — only entity kinds with implemented `applyPublishToLiveEntity` paths (e.g. menu item image); most hardcoded homepage slots remain code-managed.
3. **Revision coverage** — writes that bypass CMS do not appear in revision history.
4. **Playwright** — install browsers + configure `E2E_*` env for full CRM + CMS + public media regression.
5. **Visual EN/RU matrix** — unverified without baseline captures.
6. **`peacock-app/`** — breaks root `tsc`; exclude or fix separately.

## 14. Phase 04 acceptance matrix

| Requirement | Status |
| --- | --- |
| Preserve all existing website images | **Met** |
| Inventory + manifest | **Met** |
| Staging import + idempotency | **Met** (staging) |
| Slot mappings (49) | **Met** |
| JPG/WebP collision handling | **Met** (skip + archival ID) |
| Content Studio | **Met** |
| Draft CRUD + workflow APIs | **Met** |
| Draft UI (full editor) | **Partial** |
| Preview (auth) | **Implemented**, not browser-verified |
| Translation Center (DB) | **Met** |
| Publishing Center | **Met** (API+UI partial verify) |
| Revisions + restore-as-draft | **Met** |
| Transactional publish | **Met** (503/409) |
| CMS permissions | **Met** |
| OpenAPI CMS | **Met** |
| Integration tests | **Partial** (skipped without replica set) |
| Playwright suite | **Blocked** (browsers) |
| Visual regression matrix | **Not verified** |
| Production audit | **Blocked** (owner) |
| Production import | **Not executed** |
| No public URL cutover | **Met** |
| No Phase 05 | **Met** |

## Related artifacts

- `docs/ADMIN_UPGRADE_PHASE_04_CMS_REPORT.md` (updated)
- `docs/EXISTING_WEBSITE_MEDIA_IMPORT_REPORT.md` (updated)
- `docs/EXISTING_WEBSITE_MEDIA_INVENTORY.md`
- `data/existing-website-media-manifest.json`
- `data/existing-website-media-import-execution.json`
- `data/media-reconciliation-table.json`
- `data/media-slot-verification.json`
- `data/dynamic-website-media-audit.json`