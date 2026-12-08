# Admin V2 — Release Candidate Final Verification

**Date:** 2026-12-08  
**Phases in scope:** 01–10 (no Phase 11)  
**Production deployment:** NOT EXECUTED

---

## Sign-off decisions

| Stage | Decision |
|-------|----------|
| **DEVELOPMENT** | **GO** |
| **STAGING** | **CONDITIONAL GO** |
| **PRODUCTION READINESS** | **CONDITIONAL GO** |
| **PRODUCTION DEPLOYMENT** | **NOT EXECUTED** |

Staging/production conditions: owner secrets, Atlas backup drill on staging, mandatory notification cron soak, index preflight on live data, UAT sign-off.

---

## 1. MFA environment (authoritative)

| Item | Result |
|------|--------|
| **Authoritative variable** | `STAFF_MFA_ENCRYPTION_KEY` (`src/lib/staff/mfa-crypto.ts`) |
| **Incorrect alias** | `PEACOCK_MFA_ENCRYPTION_KEY` — **not read**; corrected in Phase 10 runbooks and `.env.production.example` |
| **Production without key** | Throws — cannot use AUTH_SECRET-derived key when `PEACOCK_ENV=production` |
| **`verify-env` production** | Now requires valid 32-byte base64 `STAFF_MFA_ENCRYPTION_KEY` (no placeholders) |

---

## 2. Dependency security audit

| Command | Result |
|---------|--------|
| `pnpm audit` (full) | **Before overrides:** 1 critical, 3 high, 2 moderate. **After `pnpm.overrides`:** prod **2 moderate** (`minimatch` via `swagger-ui-react` /api-docs only) |
| `pnpm audit --prod` | **2 moderate** — dev `eslint`/`cross-spawn` no longer in prod tree |
| **dompurify** | Override `>=3.5.0` — **resolved** (was high via swagger-ui) |
| **cross-spawn** | Override `>=7.1.1` — **dev-only** (eslint); not Linux VPS runtime exposure |
| **Critical exploitable in prod** | **None identified** after overrides |

Unresolved: upgrade or replace `swagger-ui-react` dependency chain for `minimatch` (moderate DoS in admin OpenAPI UI only).

---

## 3. Integrity verification (focused)

| Area | Status | Evidence |
|------|--------|----------|
| Parallel worker claims | **VERIFIED** | `notifications.integration.test.ts` `Promise.all` race |
| Expired lease recovery | **VERIFIED** | Stale `PROCESSING` reclaim + single inbox count |
| Stale finalize wrong worker | **VERIFIED** | Existing lease mismatch test |
| Retry idempotency | **VERIFIED** | Unique inbox index + second-pass count |
| Transactional public order | **VERIFIED** | `runDiningTransaction` in `createOrder` |
| Check-in-and-seat rollback | **VERIFIED** | `dining-check-in-seat-rollback.integration.test.ts` |
| Media archive concurrency | **VERIFIED** | Existing `media-archive*.integration.test.ts` (Phase 06) |
| Preference filtering | **VERIFIED** (10) | Integration opt-out test |
| Cross-recipient archive | **VERIFIED** (10) | Integration `patchNotification` rejection |
| Production test DB guard | **VERIFIED** (10) | `getEnv()` + `tests/unit/env-isolation.test.ts` |

---

## 4. Notification QA

| Workflow | Status |
|----------|--------|
| Domain event → processor → inbox | E2E `admin-notifications.spec.ts` |
| Read / archive / restore | E2E + integration |
| Preferences PATCH | E2E |
| Cross-account isolation | E2E |
| Rules enforcement | Integration (Phase 10) |
| External channel NOT_CONFIGURED | E2E delivery check |
| Full 27-step matrix | **PARTIAL** — core paths covered, not exhaustive |
| Role demotion / revoked session | **PARTIAL** — cross-account; session revoke via security APIs not full E2E |

---

## 5. Playwright skips

| Skip | Cause | Impact |
|------|-------|--------|
| Auth setup (2×) | Optional role credentials when env unset | **Low** — default e2e role env applies in CI |
| Conditional `test.skip` in specs | Empty notification list for cross-account probe | **Low** — rare on fresh DB |

**Latest E2E:** **174 passed**, **2 skipped**, **0 failed** (includes notification viewport pack).

---

## 6. Admin polish

| Item | Status |
|------|--------|
| Metric registry KPI labels | **COMPLETED** — executive overview labels registered |
| Notification responsive screenshots | **COMPLETED** — `admin-notifications-viewports.spec.ts` (light/dark × 5 widths) |
| OpenAPI full schemas | **PARTIAL** — summaries remain; not expanded this pass |

---

## 7. Original website preservation

| Check | Result |
|-------|--------|
| `pnpm media:verify-slots` | **49/49**, 0 issues |
| `pnpm media:verify-original-checksums` | **51/51** match `data/existing-website-media-manifest.json` (generated **2026-12-08**) |
| Historical baseline | **LIMITATION** — no owner-attested pre-project Git checksum manifest; 2026-12-08 file is **prospective**, not historical proof |
| Protected public paths | **No Phase 10 edits** under `src/app/[locale]`, `public/**`, etc. |

---

## 8. Production environment safety

- `getEnv()` **throws** if `PEACOCK_ENV=production` + `NODE_ENV=production` and `CI=1` or `PEACOCK_USE_TEST_MONGO=1`.
- Isolated Mongo remains available for **builds/tests** when not in production runtime mode.
- `.env.production.example` documents `STAFF_MFA_ENCRYPTION_KEY`, `PEACOCK_NOTIFICATION_PROCESSOR_SECRET`, `PEACOCK_LEGACY_JWT_ALLOW=0`.

---

## 9. Backup / restore drill

| Item | Result |
|------|--------|
| Tool | `pnpm mongo:backup-drill` (`scripts/isolated-mongo-backup-drill.ts`) |
| Execution | **SUCCESS** on isolated `peacock_beach_dev` — dump ~947ms, restore ~391ms, counts matched, restore DB dropped |
| Production | **NOT EXECUTED** — owner must run Atlas snapshot + staging restore |

---

## 10. Notification scheduler

| Item | Result |
|------|--------|
| `pnpm notifications:process` | **Refactored** to HTTP `POST` local `/api/admin/notifications/process` (requires **running app**) — matches VPS cron with systemd |
| CLI without server | **N/A** — use API while app up, or integration/E2E tests |
| Reminders | `pnpm notifications:reminders` → same endpoint `?reminders=1` |
| E2E processor | **VERIFIED** — bearer secret against test server |
| Production cron | **Documented mandatory** when in-app notifications ship (`ADMIN_PHASE_10_PRODUCTION_DEPLOYMENT_RUNBOOK.md`) |

**Staging soak (owner):** enable cron 24–48h on staging; monitor `/admin/notifications/health` and `/var/log/peacock-notifications.log`.

---

## 11. Git release scope

**Functional (representative):** notification processor lease reclaim, transactional orders, security/follow-up emits, env isolation, MFA/docs correction, metric registry, processor HTTP CLI, E2E/integration expansion, backup drill script, pnpm overrides.

**Incidental / generated (exclude from release notes unless owner wants):** `tests/e2e/screenshots/**`, `data/media-slot-verification.json` timestamps, `pnpm-lock.yaml` from overrides.

**Not committed/tagged:** Owner must `git tag vRC-x` at approved commit; deploy via `git fetch origin tag <tag> && git checkout <tag>` (no pull after tag).

---

## 12. Final quality gates (this pass)

| Gate | Result |
|------|--------|
| `pnpm mongo:rs:verify` | PASS |
| `pnpm typecheck` | PASS |
| `pnpm lint` | PASS |
| `pnpm test` | **99 passed**, 51 skipped |
| `pnpm test:integration` | **51 passed** |
| `pnpm build` (isolated test Mongo) | PASS |
| `pnpm test:e2e` | **174 passed**, 2 skipped |
| `pnpm media:verify-slots` | PASS |
| `pnpm media:verify-original-checksums` | PASS |

---

## 13. Owner acceptance checklist (pre-production)

1. Tag release commit and approve scope (exclude incidental screenshots if desired).
2. Set `STAFF_MFA_ENCRYPTION_KEY`, `PEACOCK_NOTIFICATION_PROCESSOR_SECRET`, production `AUTH_SECRET`.
3. Atlas backup + **restore drill to staging**.
4. Read-only DB preflight + approved `pnpm db:indexes`.
5. Deploy build **without** `CI=1` / `PEACOCK_USE_TEST_MONGO=1`.
6. Enable notification cron; verify health workspace.
7. Public EN/RU smoke + admin UAT.
8. Production sign-off recorded.

---

## Related documents

- `ADMIN_V2_FINAL_PRODUCT_SIGNOFF.md`
- `ADMIN_PHASE_10_RELEASE_BLOCKERS.md`
- `ADMIN_PHASE_10_PRODUCTION_DEPLOYMENT_RUNBOOK.md`
- `ADMIN_PHASE_10_ROLLBACK_RECOVERY_RUNBOOK.md`