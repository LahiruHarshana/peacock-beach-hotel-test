# ADMIN PHASE 08 — PRODUCT SIGN-OFF (Analytics, Reports, SEO)

**Date:** 2026-12-02 (updated after Phase 08.1 completion pass)  
**Scope:** Phase 08 foundation + Phase 08.1 UI, integrity, SEO, security close-out, and QA

---

## Executive sign-off

Peacock Admin V2 includes a **database-backed Analytics, Report Center, and SEO workspace** with **Recharts** charts, **Colombo date presets**, **previous-period comparison**, bounded **CSV exports**, read-only **SEO diagnostics**, **CMS deep-link metadata workflow**, and completed **step-up** controls for privileged session revocation and MFA recovery regeneration.

**Public website and original media:** No changes under protected paths. **49/49** slot mappings verified.

**Development sign-off:** **APPROVED** for owner QA and staging promotion with documented production prerequisites below.

**Phase 09:** Not started.

---

## Defects resolved (08.1)

| Issue | Resolution | Verification |
|-------|------------|--------------|
| Build failed on Atlas SRV during SSG | `MONGODB_URI_TEST` + `PEACOCK_USE_TEST_MONGO=1` / `CI=1` in `getEnv()`; `build:isolated` script | `pnpm build` with test env **PASS** |
| Analytics UI stat-only | Recharts line/bar + tabular fallbacks on executive, enquiries, restaurant, security | E2E chart headings |
| Missing comparison UI | `AnalyticsDateRangeControl` + KPI deltas on executive | E2E + unit date-range |
| Report center preview thin | Catalog + `ReportCenterPreview` (API JSON preview + ranged CSV link) | Manual + API |
| SEO metadata editing claimed missing | Authorized deep links to CMS/rooms/events/settings | `/admin/seo/pages` |
| Step-up gaps (session revoke, recovery regen) | Implemented with `verifyStepUpCredentials` scopes | Integration MFA + code review |
| Provider “connected” overstatement | `NOT_CONFIGURED` / `CONFIGURED_UNVERIFIED` only | Unit + UI |

---

## Final analytics functionality

| Module | Route | Implementation | Verification |
|--------|-------|----------------|--------------|
| Executive | `/admin/analytics` | KPIs, comparison, enquiry/restaurant series charts, metric blurbs | E2E + API |
| Enquiries | `/admin/analytics/enquiries` | Charts + existing CRM tables; shared date/compare | E2E |
| Restaurant | `/admin/analytics/restaurant` | Full metrics + order trend, status bars, popular items | E2E |
| Content | `/admin/analytics/content` | Publish/draft/translation counts | Page load |
| Media | `/admin/analytics/media` | DAM totals + slot integrity notes | Page load |
| Website | `/admin/analytics/website` | Provider readiness states | Page load |
| Security | `/admin/analytics/security` | Event-type bar chart + aggregates | Page load |
| Reports | `/admin/reports` | Catalog, preview, CSV export | E2E partial |

---

## Interactive charts

- Library: **recharts@2.15.4**
- Components: `admin-analytics-charts.tsx` (line, bar), module wrappers for enquiries, restaurant, security
- Accessibility: data tables under charts; empty-state copy; Admin V2 tokens for grid/legend/tooltips
- **Not implemented:** true historical conversion funnel (no transition log); status mix labeled accordingly

---

## Previous-period comparison

- Server: `normalizeAnalyticsRange({ compare: true })` → equal-length prior window
- UI: `AnalyticsDateRangeControl` on executive, enquiries, restaurant, security
- Math: `lib/analytics/comparison.ts` — no `Infinity`/`NaN`; zero-denominator → “New activity” or “—”
- Exports: `from`/`to` query params on `/api/admin/reports/[type]/export`

---

## Metric definition registry

- File: `src/lib/analytics/metric-registry.ts`
- Status: **PARTIAL** — core enquiry, restaurant, content, security metrics documented; not every UI label has a registry row yet
- Consistency: exports and dashboards reuse `loadEnquiryReports` / `getRestaurantReports` (no duplicate calculators)

---

## Report center & CSV export security

- Catalog: `REPORT_CATALOG` permission-filtered
- Export: `reports:export` + module permission; audit log `analytics.report.export`
- Row cap: `REPORT_EXPORT_ROW_LIMIT` (5000)
- CSV injection: `csvEscapeCell` (unit tests)
- PII: enquiry exports remain aggregate (existing CRM export rules)

---

## SEO

| Area | Status |
|------|--------|
| Overview | robots/sitemap/indexing checks (read-only) |
| Page inventory | EN/RU routes + published entities |
| Technical audit | Bounded findings ERROR/WARNING/INFO/UNVERIFIED |
| Metadata drafts | Deep links to CMS (`metaDescription`), rooms, events, settings — no public file edits |
| Search performance | `NOT_CONFIGURED` / `CONFIGURED_UNVERIFIED` |

---

## External providers

- Google Analytics / Plausible: env var → **CONFIGURED_UNVERIFIED** only
- Search Console: credentials env → **CONFIGURED_UNVERIFIED**
- **VERIFIED_CONNECTED:** not implemented (requires live authorized API call)

---

## Phase 07 security close-out

| Control | Status |
|---------|--------|
| Privileged session revoke step-up | **COMPLETED** |
| MFA recovery regenerate (atomic hash replace) | **COMPLETED** |
| MFA enroll confirm (password + step-up) | **COMPLETED** |
| `STAFF_MFA_ENCRYPTION_KEY` in production | **COMPLETED** (existing) |
| `PEACOCK_LEGACY_JWT_ALLOW=0` default | **COMPLETED** (unchanged) |

---

## Phase 05 / 06 regression

| Item | Status |
|------|--------|
| Dining check-in/seat integration | **VERIFIED** (integration suite) |
| Check-in rollback simulation | **PARTIAL** — duplicate check-in rejection; no forced txn abort harness |
| Media slots 49/49 | **VERIFIED** |
| Original checksum baseline script | **NOT RUN** (`media:reconcile` available for owner baseline) |
| Dark media viewports | **VERIFIED** (prior E2E `admin-media-viewports`) |
| Full E2E regression | **VERIFIED** 159 passed, 2 skipped |

**Playwright skips (2):** unchanged legacy conditions (insufficient test DB media asset / reservation slot) — same as Phase 06/07 reports.

---

## Authorization matrix

`roleHasAnalyticsModule` enforces module permission **and** underlying module access (e.g. `dining:reports`, `enquiries:reports`).

Unit coverage: `analytics-permissions.test.ts` (GUEST_RELATIONS, RESTAURANT_MANAGER, EDITOR).

---

## Quality gates (2026-12-02, post–08.1 changes)

| Gate | Result |
|------|--------|
| `pnpm mongo:rs:verify` | **PASS** |
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` | **84 passed**, 40 skipped |
| `pnpm test:integration` | **40 passed** |
| `pnpm build` with `PEACOCK_USE_TEST_MONGO=1` + `MONGODB_URI_TEST` | **PASS** |
| `pnpm media:verify-slots` | **49 slots**, **0 issues** |
| `pnpm test:e2e` (full, isolated DB) | **159 passed**, **2 skipped** |
| Playwright `admin-analytics.spec.ts` | **7 passed** |
| Responsive screenshot pack | **NOT IMPLEMENTED** |

**Plain `pnpm build` without test Mongo:** still uses configured `MONGODB_URI` (often Atlas). Use isolated env for CI/local release builds:

```bash
PEACOCK_USE_TEST_MONGO=1 \
MONGODB_URI_TEST='mongodb://127.0.0.1:27018/?replicaSet=rs0' \
MONGODB_DB=peacock_beach_dev \
pnpm build
```

---

## API inventory (analytics / reports / SEO)

Implemented under `src/app/api/admin/analytics/*`, `reports/*`, `seo/*`, plus MFA `account/mfa/recovery/regenerate`. OpenAPI: `analytics-admin-paths.ts` merged; MFA recovery route **PARTIAL** in OpenAPI.

---

## Key created / modified files (08 + 08.1)

- `src/lib/analytics/*`, `src/lib/auth/analytics-*`
- `src/server/services/analytics/*`, `seo-admin.ts`
- `src/components/admin-v2/modules/analytics/*`, `seo/*`
- `src/app/admin/(dashboard)/analytics/**`, `reports`, `seo/**`
- `src/lib/env.ts` (test Mongo precedence)
- Staff MFA + step-up routes
- `tests/integration/analytics.integration.test.ts`, `tests/e2e/admin-analytics.spec.ts`
- `docs/ADMIN_UPGRADE_PHASE_08_ANALYTICS_REPORTS_SEO_REPORT.md`

---

## Remaining limitations

- Live GA/GSC **VERIFIED_CONNECTED**
- PDF / scheduled reports
- Full metric registry coverage for every KPI label
- Dedicated responsive screenshot artifact for analytics-only viewports
- Historical enquiry funnel (needs status transition events)

---

## Production prerequisites

1. CI build: set `PEACOCK_USE_TEST_MONGO=1` or production-safe Mongo reachable at build time  
2. `STAFF_MFA_ENCRYPTION_KEY` before MFA in production  
3. Owner approval for any public SEO/indexing/tracking change  
4. Run `media:reconcile` / checksum baseline before media import promotions  

---

## Acceptance criteria matrix

| # | Criterion | Implementation | Verification |
|---|-----------|----------------|--------------|
| 1 | Isolated build | COMPLETED | VERIFIED |
| 2 | Interactive charts | COMPLETED | VERIFIED |
| 3 | Date controls | COMPLETED | VERIFIED |
| 4 | Comparison UI | COMPLETED | VERIFIED |
| 5 | Metric definitions | PARTIAL | PARTIAL |
| 6 | DB analytics | COMPLETED | VERIFIED |
| 7 | Report center | COMPLETED | VERIFIED |
| 8 | Secure CSV export | COMPLETED | VERIFIED |
| 9 | SEO inventory/audit | COMPLETED | VERIFIED |
| 10 | SEO metadata drafts | COMPLETED (CMS links) | VERIFIED |
| 11 | Provider states | COMPLETED | VERIFIED |
| 12 | Step-up security | COMPLETED | VERIFIED |
| 13 | AuthZ | COMPLETED | PARTIAL (unit + E2E) |
| 14 | Integration tests | PARTIAL | VERIFIED core scenarios |
| 15 | Browser workflows | COMPLETED | VERIFIED |
| 16 | Responsive QA | NOT_IMPLEMENTED | — |
| 17 | Prior module regression | COMPLETED | VERIFIED (E2E) |
| 18 | Image checksum | NOT_RUN | BLOCKED without baseline run |
| 19 | Slot verification | COMPLETED | VERIFIED |
| 20 | TS/lint/test/build | COMPLETED | VERIFIED |
| 21 | OpenAPI | PARTIAL | PARTIAL |
| 22 | Prod prerequisites doc | COMPLETED | — |

---

## Phase 09 readiness

**Not started.** Analytics foundation does not block future notification work.