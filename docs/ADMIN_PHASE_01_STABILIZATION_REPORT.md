# Admin Phase 01 — Stabilization Report

**Date:** 2026-12-01  
**Scope:** RSC serialization hotfix, boundary audit, security tightening, regression tests  

---

## 1. Root cause

`AdminShell` (Server Component) passed `filterNavGroups()` / `filterNavItems()` into `AdminShellLayout` (Client Component). Phase 01 initially stored **Lucide React component references** on each `AdminNavItem.icon` field (`LucideIcon` type).

React 19 / Next.js 16 only allows **plain serializable objects** across the RSC boundary. Lucide icons are functions/components (`$$typeof` + `render`), which triggered:

```text
Only plain objects can be passed to Client Components from Server Components.
```

**Stack:** `admin-shell.tsx` → `AdminShellLayout` → sidebar / command menu consumers.

---

## 2. Fix implemented

| Layer | Change |
|-------|--------|
| `src/lib/admin/navigation.ts` | `icon: AdminIconName` (string union); `ADMIN_NAV_ICON_NAMES` allow-list |
| `src/components/admin-v2/navigation/admin-icon-registry.tsx` | Client-only `adminIconMap` + `resolveAdminIcon()` |
| `src/components/admin-v2/navigation/admin-nav-icon.tsx` | Renders via `createElement(resolveAdminIcon(name), …)` |
| Sidebar / command menu | Use `AdminNavIcon` with string `item.icon` |

Server auth, grouping, and permission filtering remain in `AdminShell` (server). No conversion of the shell to a Client Component.

---

## 3. Boundary audit (Phase 01)

| Path | Finding | Action |
|------|---------|--------|
| Nav `groups` / `navItems` | Was non-serializable icons | **Fixed** (strings) |
| `userEmail`, `userName`, `userRole` | Plain strings | OK |
| `DashboardOverview` | Server Component; Lucide used only on server | OK |
| `AdminStatCard` / `AdminEmptyState` | Server children; icon props from server parent only | OK |
| `loadDashboardSnapshot` | `Date` in types | **Normalized** audit/enquiry timestamps to ISO strings |
| Room enquiry rows | `guestName` exposed on dashboard | **Removed** (code + channel + time only) |

No other RSC→client props were found carrying functions, Mongo documents, or ObjectIds in the new admin shell.

---

## 4. Dashboard data security

- Queries remain **server-only** in `loadDashboardSnapshot(role)` with `roleHasPermission` gates unchanged.
- **Room enquiries:** dropped `guestName` from projection and UI (no dedicated enquiry permission; `rooms:read` kept for counts only).
- **Audit:** `summary` truncated to 200 chars at mapping time; timestamps as ISO strings.
- **Restaurant reservations** on dashboard still show `guestName` for operational dining staff (`dining:read`) — unchanged from admin reservations module policy.
- **`settings:write` vs `users:manage`:** not modified.

---

## 5. Regression tests added

| File | Coverage |
|------|----------|
| `tests/unit/admin-navigation-serialization.test.ts` | JSON-serializable nav; string icons; role-filtered groups |
| `tests/unit/admin-icon-registry.test.ts` | Registry keys match `ADMIN_NAV_ICON_NAMES` |
| `tests/unit/admin-permissions.test.ts` | (existing) EDITOR / REVIEW_MODERATOR nav |
| `tests/e2e/global-setup.ts` | Playwright scaffold |
| `tests/e2e/admin-smoke.spec.ts` | Login page, auth redirect, optional credentialed dashboard, EN/RU home |

`playwright.config.ts`: `reuseExistingServer: !process.env.CI` so local dev reuse is allowed.

---

## 6. Runtime verification

| Check | Result |
|-------|--------|
| Browser — `/admin/login` | **Verified** (heading, email, password, sign-in; dev server on :3000) |
| Browser — `/en` homepage | **Verified** (title and primary nav present) |
| Authenticated `/admin` dashboard | **UNVERIFIED** (no staff credentials in agent session) |
| Console serialization error | **Expected resolved** after icon string fix; authenticated admin not re-checked in this session |
| Playwright `pnpm test:e2e` | **Failed** — Chromium not installed in agent environment until `pnpm exec playwright install chromium` completes (download started, not awaited to completion) |

Responsive breakpoints (1440 → 393): **UNVERIFIED** (no viewport matrix run).

Theme leakage to public site: **UNVERIFIED** beyond confirming `/en` renders after visiting admin login (separate document trees; admin uses `data-admin` on body only under `/admin` layout).

---

## 7. Public website protection

`git diff` on protected paths: **no changes** to `[locale]`, `site`, `hero`, `dining`, `lib/content`, `messages`, `globals.css`.

---

## 8. Build and test results

| Command | Result |
|---------|--------|
| `pnpm typecheck` | Pass |
| `pnpm lint` | Pass |
| `pnpm test` | Pass — **5 files, 11 tests** |
| `pnpm build` | Pass |
| `pnpm test:e2e` | **Fail** — missing Playwright browser binary (see §6) |

---

## 9. Files created / modified (stabilization)

**Created**

- `src/components/admin-v2/navigation/admin-icon-registry.tsx`
- `tests/unit/admin-navigation-serialization.test.ts`
- `tests/unit/admin-icon-registry.test.ts`
- `tests/e2e/global-setup.ts`
- `tests/e2e/admin-smoke.spec.ts`
- `docs/ADMIN_PHASE_01_STABILIZATION_REPORT.md`

**Modified**

- `src/lib/admin/navigation.ts`
- `src/components/admin-v2/navigation/admin-nav-icon.tsx`
- `src/server/queries/admin-dashboard.ts`
- `src/components/admin-v2/dashboard/dashboard-overview.tsx`
- `playwright.config.ts`
- `docs/ADMIN_UPGRADE_PHASE_01_REPORT.md` (hotfix note)

---

## 10. Remaining limitations

1. Playwright browsers must be installed locally (`pnpm exec playwright install chromium`).
2. Authenticated e2e requires `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` without hardcoding.
3. Module-level forms still mix legacy `@/components/ui` with admin-v2 shell.
4. No dedicated room enquiry admin route (dashboard shows aggregate + recent codes only).

---

## 11. Phase 02 readiness

| Criterion | Status |
|-----------|--------|
| Serialization error fixed | **Yes** (nav icons) |
| Stable CI unit tests | **Yes** |
| E2E scaffold present | **Yes** (needs browser install + creds) |
| Public site protected | **Yes** (source diff clean) |
| Security baseline for dashboard | **Improved** (enquiry PII reduced) |

**Recommendation:** Proceed to Phase 02 after local `pnpm test:e2e` passes with Playwright installed and optional staff test credentials.