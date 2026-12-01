# Admin Upgrade — Phase 01 Implementation Report

**Date:** 2026-12-01  
**Scope:** Premium admin shell, design system, dashboard, login, existing module integration  
**Public website:** Protected paths verified unchanged (see §8)

> **Stabilization (2026-12-01):** RSC serialization hotfix, dashboard DTO hardening, and regression tests are documented in [`ADMIN_PHASE_01_STABILIZATION_REPORT.md`](./ADMIN_PHASE_01_STABILIZATION_REPORT.md).

---

## 1. Implementation summary

Phase 01 delivers an **isolated admin UI layer** (`admin-v2`, `admin.css`, Inter typography on `data-admin` only) with:

- Grouped sidebar navigation, collapse + mobile drawer, light/dark themes (admin-scoped)
- Top header with breadcrumbs, ⌘K navigation search, account menu, theme toggle
- **Operational dashboard** backed by new read-only query `loadDashboardSnapshot`
- Redesigned staff login (password visibility, admin tokens)
- Existing routes and business logic **preserved** (forms, APIs, permissions)

No public marketing files, `globals.css` tokens, or locale messages were modified.

---

## 2. Before-and-after architecture

| Before | After |
|--------|--------|
| Single-column sidebar + ivory marketing tokens | Sidebar `#102E30` + page `#F5F7FA` via `[data-admin]` CSS variables |
| Marketing fonts (DM Sans, Instrument Serif) on admin | **Inter** via `next/font` on admin layout only |
| 3 KPI cards on overview | Permission-aware dashboard sections (metrics, attention, dining, enquiries, audit) |
| Flat nav list | Grouped: Workspace / Content / Restaurant / Administration |
| No dark mode, no command palette | Persisted theme + navigation command palette (no fake global search) |

Backend unchanged: repositories, `/api/admin/*`, NextAuth, Zod schemas.

---

## 3. Completed features

- [x] Admin-specific design tokens (`src/app/admin/admin.css`)
- [x] Admin shell (sidebar, header, breadcrumbs, mobile drawer)
- [x] Sidebar expand/collapse with `localStorage`
- [x] Permission-filtered navigation (`src/lib/admin/permissions.ts`)
- [x] Dashboard KPIs from MongoDB (role-gated)
- [x] Needs attention, quick actions, restaurant summaries, enquiries list, audit snippet
- [x] Light/dark themes (admin only, `data-theme` on `body[data-admin]`)
- [x] Login redesign (NextAuth credentials flow preserved)
- [x] Loading / error states for dashboard route group
- [x] Reusable admin-v2 UI primitives (button, card, stat card, badge, skeleton, empty, input, field error)
- [x] Unit test for RBAC nav filtering

**Not implemented (honest gaps vs Phase 01 wish-list):**

- [ ] Full component library surface (AdminDialog, AdminDataTable pagination, AdminFilterBar, etc.) — **partial**; core primitives only
- [ ] Notifications center — **omitted** (no real notification backend)
- [ ] Runtime visual regression / Playwright public smoke — **not run** (`tests/e2e/` still absent)
- [ ] Before/after screenshots — **not captured** (no automated browser run in this session)

---

## 4. Created files

```
src/app/admin/admin.css
src/lib/admin/navigation.ts
src/lib/admin/formatters.ts
src/lib/admin/permissions.ts
src/lib/admin/timezone.ts
src/server/queries/admin-dashboard.ts
src/components/admin-v2/** (layout, ui, dashboard, providers, feedback, forms)
tests/unit/admin-permissions.test.ts
docs/ADMIN_UPGRADE_PHASE_01_REPORT.md
```

---

## 5. Modified files (admin-only)

```
src/app/admin/layout.tsx
src/app/admin/login/layout.tsx
src/app/admin/(dashboard)/page.tsx
src/app/admin/(dashboard)/loading.tsx
src/app/admin/(dashboard)/error.tsx
src/components/admin/admin-shell.tsx
src/components/admin/admin-page.tsx
src/components/admin/admin-login-form.tsx
src/components/admin/admin-sign-out-button.tsx
src/components/admin/menu-item-image-picker.tsx  (lint-only: removed redundant effect)
```

---

## 6. Dashboard data sources

| Widget | Source | Permission |
|--------|--------|------------|
| Room counts | `rooms` collection | `rooms:read` |
| Event counts / upcoming | `events` (`PUBLISHED`, `endAt >= now`) | `events:read` |
| Pending reviews | `reviews` `PENDING` | `reviews:read` |
| Reservations today | `table_reservations` where `date = Asia/Colombo today` | `dining:read` |
| Active orders | `dining_orders` `RECEIVED|PREPARING|READY` | `dining:read` |
| Order status breakdown | aggregation on `dining_orders` | `dining:read` |
| Upcoming reservations | `table_reservations` sample | `dining:read` |
| Room enquiries | `room_enquiries` count + latest 5 | `rooms:read` |
| Translation gaps | rooms/events missing empty EN/RU fields | `rooms:read` / `events:read` |
| Recent activity | `audit_logs` limit 8 | `audit:read` |

**Timezone:** `Asia/Colombo` via `src/lib/admin/timezone.ts` (admin-only).

No invented trends, revenue, or occupancy metrics.

---

## 7. Security considerations

- **RBAC unchanged.** Navigation hiding is not authorization; APIs still use `requireAdminPermission`.
- **`settings:write` vs `users:manage` mismatch** (per audit): Settings nav/API still require `users:manage`. **Not changed** in Phase 01.
- Dashboard queries run server-side in RSC with the authenticated user's role — no broadened permissions.
- Enquiry list shows guest name + code only (no email/phone in dashboard projection).
- Login errors remain generic; rate limit messaging preserved.

---

## 8. Public website protection verification

`git diff` against protected paths returned **no changes**:

- `src/app/[locale]/**`
- `src/components/site/**`, `hero/**`, `dining/**`
- `src/lib/content/**`
- `messages/en.json`, `messages/ru.json`
- `src/app/globals.css`

Admin still imports `globals.css` for Tailwind base compilation; **public tokens in that file were not edited**.

Runtime public visual regression: **UNVERIFIED** (no Playwright run).

---

## 9. Build and test results

| Check | Result |
|-------|--------|
| `pnpm typecheck` | **Pass** |
| `pnpm lint` | **Pass** (after provider + menu picker fixes) |
| `pnpm test` | **Pass** — 3 files, 6 tests |
| `pnpm build` | **Pass** (Next.js 16.4.6) |

---

## 10. Responsive design verification

Implemented patterns (not device-tested in this session):

- Mobile sidebar drawer + menu button
- Responsive KPI grid (`sm:grid-cols-2`, `xl:grid-cols-4`)
- Horizontal scroll tables via existing `adminTableClass()`
- Command search compact control on small screens

**UNVERIFIED:** manual checks at 1440 / 1280 / 1024 / 768 / 393 px.

---

## 11. Known limitations

1. Module editors (rooms, events, dining forms) still use legacy `@/components/ui/*` controls — functional, visually mixed.
2. Command palette searches **navigation only**, not records.
3. Room enquiries displayed on dashboard but **no dedicated admin route** yet.
4. Media/settings pickers unchanged functionally.
5. `REVIEW_MODERATOR` sees overview + reviews only — by design.
6. E2E: `tests/e2e/` added; requires `pnpm exec playwright install chromium` before `pnpm test:e2e`.

---

## 12. Recommended Phase 02 scope

1. **Enquiry inbox** page + `GET /api/admin/enquiries` (read-only, RBAC)
2. **Settings permission alignment** (`settings:write` for Editors) — product decision required
3. **AdminDataTable** with pagination wired to existing list APIs
4. **Migrate module forms** to admin-v2 inputs + consistent validation display
5. **Staff management UI** wrapping existing scripts
6. **Playwright smoke** for admin login + public homepage unchanged check
7. Optional: split `globals.css` import so admin uses Tailwind without loading full public animation utilities

---

## 13. RBAC note (documented, not fixed)

`src/lib/auth/roles.ts` defines `settings:write`, but settings routes and nav use `users:manage`. Editors cannot access Website Settings. Phase 01 intentionally preserves this policy.

---

## 14. Post-implementation stabilization

Navigation icons were migrated from `LucideIcon` references to serializable `AdminIconName` strings with a client registry. Dashboard enquiry rows no longer include guest names. See [`ADMIN_PHASE_01_STABILIZATION_REPORT.md`](./ADMIN_PHASE_01_STABILIZATION_REPORT.md).

---

*End of Phase 01 report.*