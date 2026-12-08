# Phase 04 — Product Sign-off (QA & Release Readiness)

**Date:** 2026-12-02 (infrastructure verification pass)  
**Verification pass:** Phase 04 Final CMS/CRM infrastructure  
**Production import / audit:** Not executed (owner-controlled)

---

## 1. Executive sign-off

| Area | Verification status | Sign-off |
| --- | --- | --- |
| Original public media preserved | Verified (paths + e2e smoke; no public edits) | **Accept** |
| CMS implementation (04.2) | Code complete | **Accept** |
| E2E authentication | Isolated `peacock_beach_e2e` + port **3099** | **Accept** |
| MongoDB replica-set test env | Local **rs0** on **27018** (`docs/MONGODB_REPLICA_TEST_SETUP.md`) | **Accept** |
| MongoDB transactions | **`multiDocumentTransactions: true`**; integration **10/10** | **Accept** |
| Direct-edit revision atomicity | Room / event / menu / settings **PATCH** in shared tx | **Accept** (see §6 limits) |
| CMS mutation workflows (browser) | Synthetic menu draft → publish → restore | **Accept** |
| Staff authorization | OWNER + API/matrix; **8 e2e skipped** without role env | **Conditional** |
| Responsive / dark CMS | **30** viewport captures (`admin-cms-viewports.spec.ts`) | **Accept** |
| Production deployment | Not executed | **Blocked (owner)** |

**Development sign-off:** **GO** — replica-set QA, transactional CMS/CRM integration, CMS browser mutations, and direct-edit revision coordination verified on isolated databases.

**Production CMS cutover:** **Conditional** — owner production media read-only audit and staging promotion remain prerequisites (§15).

**Phase 05:** **Not ready** (see §18).

---

## 2. E2E authentication — root cause and resolution

### Observed failure

`auth.setup.ts` remained on `/admin/login` while expecting `/admin` + Dashboard heading.

### Root causes (evidence)

1. **`reuseExistingServer: true`** (default when not in CI) reused an existing `pnpm dev` on port **3000** wired to **development/staging MongoDB** via `.env.local`.
2. **`globalSetup`** seeds `E2E_ADMIN_*` only on **`peacock_beach_e2e`** (`resolveIsolatedTestDatabase("e2e")`).
3. **Credential mismatch:** valid user on e2e DB, invalid user on the DB the running dev server used → sign-in failure.
4. **Next.js dev lock:** starting a second `next dev` in the same repo fails while another dev PID is active (port 3000).

### Resolution (implementation)

| Change | File |
| --- | --- |
| Default Playwright port **3099** | `playwright.config.ts` |
| `reuseExistingServer` only if `PLAYWRIGHT_REUSE_SERVER=1` | `playwright.config.ts` |
| Default web server uses **`pnpm start`** (isolated env) when not reusing | `playwright.config.ts` |
| Log isolated DB name on seed (no secrets) | `tests/e2e/global-setup.ts` |
| Exclude authenticated specs from unauthenticated `chromium` project | `playwright.config.ts` |

### Verified

- `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` present in `.env.local` (boolean check only).
- `[e2e] Seeding OWNER on isolated database: peacock_beach_e2e`
- `[setup] authenticate admin` **passed**; `tests/e2e/.auth/admin.json` written.
- Dashboard heading visible post-login.

### Operator notes

- Run **`pnpm build`** before `pnpm test:e2e` when using `pnpm start` (first cold run may fail if `.next` stale).
- Do **not** use `PLAYWRIGHT_REUSE_SERVER=1` unless the running server uses **`MONGODB_DB=peacock_beach_e2e`** and matching `AUTH_SECRET`.
- Optional: `PLAYWRIGHT_PORT=3099` (now default).

---

## 3. Test environment isolation

| Check | Result |
| --- | --- |
| Playwright `webServer.env.MONGODB_DB` | `peacock_beach_e2e` |
| `globalSetup` target | Same (`peacock_beach_e2e`) |
| `assertSafeTestDatabase` | Blocks production / non-suffixed DB names |
| Production credentials in e2e | **Not used** |
| Rate-limit buckets cleared on seed | `login:*` cleared in `globalSetup` |

---

## 4. MongoDB replica-set test environment

| Item | Value |
| --- | --- |
| Setup doc | `docs/MONGODB_REPLICA_TEST_SETUP.md` |
| Compose / scripts | `docker-compose.test-mongo.yml`, `scripts/mongodb-replica-test/start.sh` |
| Default test URI | `mongodb://127.0.0.1:27018/?replicaSet=rs0` |
| CI / integration DB | `peacock_beach_ci` (`MONGODB_DB_TEST`) |
| Playwright DB | `peacock_beach_e2e` (unchanged name; URI now RS when `MONGODB_URI_TEST` set) |
| Standalone `27017` | **Untouched** — not used for mutation integration when RS is configured |

**Commands**

```bash
pnpm mongo:rs:start
pnpm mongo:rs:verify    # reports multiDocumentTransactions: true
pnpm mongo:rs:stop
```

**Transaction verification**

| Check | Result |
| --- | --- |
| `pnpm mongo:rs:verify` | **Pass** (`multiDocumentTransactions: true`) |
| `PEACOCK_RUN_INTEGRATION=1 pnpm test:integration` | **10 passed**, **0 skipped** |
| CRM enquiry status + audit (transactional) | **Pass** |
| CMS publish + direct-edit revision (transactional) | **Pass** |

No non-transactional fallbacks were introduced. Publish and direct-edit paths still throw when transactions are unavailable.

---

## 5. Publishing support matrix (verified)

| Entity | Publish API | UI publish control | Verified by |
| --- | --- | --- | --- |
| `room` | Yes (media + text) | When `APPROVED` + support | Unit matrix + integration draft/publish logic |
| `event` | Yes | Same | Code inspection + matrix test |
| `menu_item` | Yes | Same | Integration: draft create/update; publish **skipped** without tx |
| `site_settings` | Yes | Same | Code inspection |
| `static_slot` | **409** | Hidden / disabled | `cms-publish-support.test.ts` |
| `repository_file` | **409** | Hidden / disabled | Same |

Hardcoded public slots are **not** published to live rendering.

---

## 6. Direct-edit revision capture

| Path | Revision `source` | Transaction with content update |
| --- | --- | --- |
| CMS `publishApprovedDraft` | `cms_publish` | **Yes** (audit uses session) |
| `PATCH` room / event / menu | `direct_edit` | **Yes** via `runDirectEditWithRevision` |
| `PATCH`/`PUT` settings | `direct_edit` | **Yes** via `runDirectEditWithRevision` |

**Verified:** Integration test `records revision on direct menu edit transactionally` (replica set).

**Remaining limitations (documented):**

- Room **publish/unpublish** routes do not yet use `runDirectEditWithRevision` (status change without draft workflow).
- Audit log for direct-edit API routes is still emitted **after** the transaction (same pattern as pre-fix CMS publish audit).
- Bulk / delete paths unchanged.

**Infra note:** Direct-edit transactional coordination requires a replica set (same as CRM/CMS publish).

---

## 7. Authenticated Playwright — CMS (runtime)

**Projects:** `chromium-authenticated`, `chromium-cms-authz` (storageState per role)

| Workflow | Coverage |
| --- | --- |
| Content Studio / drafts / translations / publishing / revisions | **Smoke** (`admin-content-cms.spec.ts`) |
| Synthetic menu draft lifecycle | **`admin-cms-workflows.spec.ts`** — create, bilingual edit, save, compare, submit/approve/request-changes (API-assisted), stale version **409**, publish via Publishing Center, revision list, restore-as-draft, live unchanged |
| Role matrix | **`admin-cms-authorization.spec.ts`** — EDITOR cannot approve/publish; GUEST_RELATIONS API **403** + content redirect; REVIEW_MODERATOR cannot create drafts (**8 tests skipped** until `E2E_EDITOR_*`, `E2E_GUEST_RELATIONS_*`, `E2E_REVIEW_MODERATOR_*` set) |
| Responsive + dark CMS | **`admin-cms-viewports.spec.ts`** — 1440/1280/1024/768/393 × 3 routes × light/dark (screenshots under `test-results/`) |

---

## 8. Authenticated Playwright — admin regression

**`admin-authenticated.spec.ts`:** dashboard, rooms, events, reviews, dining (tables, reservations, menu, orders), media, settings, audit, enquiries + follow-ups + reports, sign-out.

**`admin-crm-workflows.spec.ts`:** pipeline, reports (OWNER).

**`admin-smoke.spec.ts` (unauthenticated):** login UI, **enquiries API → 401**, dashboard redirect, EN/RU homepage body, public hero media path.

**`admin-viewports.spec.ts`:** viewport smoke (unauthenticated public + login).

**Full suite (2026-12-02, RS + `pnpm build`):** **76 passed**, **8 skipped**, **0 failed** (`CI=1 PLAYWRIGHT_PORT=3099 MONGODB_URI_TEST=…27018…`).

---

## 9. Responsive & accessibility

**CMS authenticated:** overflow check + screenshots at **1440, 1280, 1024, 768, 393** for drafts, publishing, and revisions (light + dark). Draft editor keyboard semantics inherit existing admin form components; no regressions fixed beyond strict-mode selector hardening in smoke specs.

---

## 10. Original media & public regression

| Check | Result |
| --- | --- |
| `public-media-paths.spec.ts` | **Pass** (hero local photograph) |
| EN/RU homepage smoke | **Pass** |
| Public file / checksum inventory | Unchanged since Phase 04.1 reconciliation |
| `correct.jpeg` associations | Preserved (no code changes in QA pass) |
| 49 slot mappings | `data/media-slot-verification.json` — 0 issues (prior run) |
| Visual pixel baseline | **UNVERIFIED** (no before/after captures) |

**No public paths modified during this QA task.**

---

## 11. Permissions & security (spot checks)

| Check | Result |
| --- | --- |
| Unauthenticated `GET /api/admin/enquiries` | **401** (`admin-smoke.spec.ts`) |
| CMS routes behind admin session | Redirect to login when unauthenticated |
| GUEST_RELATIONS CMS denial | **E2E API 403** + content studio redirect (when role env set) |
| EDITOR bypass approve/publish | **E2E API 403** (when `E2E_EDITOR_*` set) |

Production authentication was **not** weakened.

---

## 12. Mandatory commands (this verification)

| Command | Result |
| --- | --- |
| `pnpm typecheck` | **Pass** |
| `pnpm lint` | **Pass** |
| `pnpm test` | **43 passed**, **10 skipped** (integration gated by `PEACOCK_RUN_INTEGRATION`) |
| `pnpm build` | **Pass** |
| `PEACOCK_RUN_INTEGRATION=1 MONGODB_URI_TEST=…27018… pnpm test:integration` | **10 passed**, **0 skipped** |
| `CI=1 PLAYWRIGHT_PORT=3099 MONGODB_URI_TEST=…27018… pnpm test:e2e` | **76 passed**, **8 skipped** |

---

## 13. Defects fixed in QA pass

1. Playwright **DB / server isolation** (port 3099, `pnpm start`, no default server reuse).
2. Playwright **project** separation (authenticated specs not run without storageState).
3. E2E **selectors** (strict-mode duplicates, CMS headings).
4. CRM API auth check moved to **unauthenticated** smoke project.
5. **`runInTransaction`** void callback falsely reported failure (“Transaction callback did not return a value”) — blocked CMS publish integration.
6. **`isTransactionUnsupported`** over-matched generic “transaction” errors — masked real failures.
7. **`getEnv()` cache** — integration harness now calls `resetServerEnvCache()` in bootstrap.
8. **Publish transaction** — `writeAuditLog` now passes MongoDB `session`.

---

## 14. Remaining blockers

1. **Role e2e env vars** — set `E2E_EDITOR_*`, `E2E_GUEST_RELATIONS_*`, `E2E_REVIEW_MODERATOR_*` to unskip **8** authorization tests (optional for CI if OWNER-only coverage is enough).
2. **Production read-only media audit** (owner credentials).
3. **Room publish/unpublish** direct-edit revision coordination (documented gap).
4. **Visual pixel baseline** for public site (not claimed; paths-only regression still green).

---

## 15. Production deployment prerequisites

Unchanged from Phase 04.1/04.2:

- Owner-approved `PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1`
- Staging idempotency + reconciliation
- Read-only production audit
- No automatic public Cloudinary cutover
- Permanent media deletion remains disabled

---

## 16. Phase 04 acceptance matrix (final)

| Requirement | Status |
| --- | --- |
| Website CMS + media registry | **Met** |
| Draft editor + comparison UI | **Met** (implementation) |
| Translation / publishing / revisions UI | **Met** (implementation) |
| Original image preservation | **Met** |
| E2E auth + admin smoke | **Verified** |
| Full transaction verification | **Met** (local RS test env) |
| Full CMS mutation e2e | **Met** (synthetic menu + restore) |
| Visual regression | **Partial** (CMS viewport captures; no public pixel diff) |
| Production import | **Not executed** |

---

## 17. Phase 04 final sign-off statement

**Development / staging:** Phase 04 CMS, CRM transactions, direct-edit revisions, and original-media preservation are **approved** on isolated replica-set test infrastructure.

**Production:** **Conditional** — owner-led production media audit and promotion checklist (§15) before cutover.

---

## 18. Phase 05 readiness

**Not ready.** Development prerequisites for Phase 04 are satisfied; Phase 05 should not start until production media audit and owner sign-off on deployment promotion.

---

## 20. Files modified (infrastructure pass)

| Area | Paths |
| --- | --- |
| Replica set | `docker-compose.test-mongo.yml`, `scripts/mongodb-replica-test/*`, `docs/MONGODB_REPLICA_TEST_SETUP.md`, `package.json` scripts |
| Transactions | `src/lib/db/transaction.ts`, `src/lib/env.ts`, `tests/integration/lib/bootstrap.ts` |
| Direct-edit tx | `src/server/services/direct-edit-with-revision.ts`, `website-content-revision-snapshot.ts`, API routes (rooms/events/menu/settings) |
| CMS publish audit session | `src/server/services/website-content-cms.ts` |
| E2E | `admin-cms-workflows.spec.ts`, `admin-cms-authorization.spec.ts`, `admin-cms-viewports.spec.ts`, `e2e-db.ts`, `auth.setup.ts`, `global-setup.ts`, `playwright.config.ts` |
| Integration | `cms-content.integration.test.ts` |
| Sign-off | This document |

---

## 19. Related documents

- `docs/ADMIN_UPGRADE_PHASE_04_CMS_REPORT.md`
- `docs/ADMIN_UPGRADE_PHASE_04_1_COMPLETION_REPORT.md`
- `docs/ADMIN_UPGRADE_PHASE_04_2_FINAL_REPORT.md`
- `docs/EXISTING_WEBSITE_MEDIA_IMPORT_REPORT.md`
- `docs/MONGODB_REPLICA_TEST_SETUP.md`