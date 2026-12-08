# ADMIN PHASE 09 — PRODUCT SIGN-OFF (Notifications, Phase 09.1)

**Date:** 2026-12-08  
**Scope:** Phase 09 core + Phase 09.1 functional completion (rule enforcement, domain hooks, authorization, QA gates)

---

## Executive sign-off

Peacock Admin V2 now has a **production-ready in-app notification pipeline**: durable events, lease-based processing, recipient/rules/preferences resolution at process time, staff bell/inbox workspaces, editable preferences and OWNER rule overrides (with step-up), delivery/health read surfaces, and expanded domain emits (CRM, dining, CMS publish, public orders, media health preflight).

**Public website and original media:** No protected public source paths were modified for this pass. **49/49** website media slot mappings verified (`pnpm media:verify-slots` → issues **0**).

**External channels:** EMAIL / SMS / WhatsApp / Telegram / PUSH remain **NOT_CONFIGURED** or **NOT_IMPLEMENTED**; in-app delivery is the supported channel.

**Development sign-off:** **APPROVED for owner QA** on isolated MongoDB with documented worker/cron prerequisites. Full 27-scenario Playwright workflow matrix and dedicated notification responsive screenshot pack remain **open**.

**Phase 10:** Not started.

---

## Defects resolved (09.1)

| Issue | Resolution | Evidence |
|-------|------------|----------|
| DB rule overrides ignored at process time | `getEffectiveNotificationRule` + `processClaimedNotificationEvent` skip/filter/priority/channels | `src/server/services/notifications/effective-rule.ts`, `process.ts`; integration tests |
| Rules UI non-functional | `NotificationsRulesWorkspace` + step-up PATCH | `src/components/admin-v2/modules/notifications/notifications-rules-workspace.tsx` |
| Preferences UI read-only | `NotificationsPreferencesWorkspace` + security category guard | `notifications-preferences-workspace.tsx`, `preferences.ts` |
| Deep link-only redaction insufficient | Title/message redaction when entity inaccessible | `inbox.ts` `sanitizeNotification` |
| Missing dining lifecycle emits | Cancel, reschedule, check-in, check-in-and-seat | `dining-reservation-allocation.ts`, `dining-operations.ts` |
| Public order emit missing | `dining.order.received` on public `createOrder` | `src/server/repositories/dining.ts` |
| CMS publish emit missing | `content.draft.published` in transaction | `website-content-cms.ts` |
| Media health hooks missing | Emit on confirmed preflight findings + dedup key | `media-dam.ts` |
| Integration tests used fake enquiry ids | Seed `room_enquiries` for processor entity checks | `tests/integration/notifications.integration.test.ts` |
| E2E bell strict-mode failure | Target notification bell button role | `tests/e2e/admin-notifications.spec.ts` |

---

## Final quality gates (2026-12-08, after code changes)

| Gate | Result |
|------|--------|
| `pnpm mongo:rs:verify` | **PASS** (replica set healthy, transactions) |
| `pnpm typecheck` | **PASS** |
| `pnpm lint` | **PASS** |
| `pnpm test` (unit) | **98 passed**, **46 skipped** |
| `pnpm test:integration` | **46 passed** (6 notification scenarios) |
| `pnpm build` (isolated test Mongo) | **PASS** |
| `pnpm test:e2e` | **161 passed**, **2 skipped**, **0 failed** |
| `pnpm media:verify-slots` | **PASS** (49 slots, 0 issues) |
| Original image checksum baseline | **NOT VERIFIED** — no approved checksum gate script in `package.json`; use `scripts/import-existing-website-media.ts` dry-run / owner baseline policy |
| Simultaneous dual-processor concurrency | **NOT RUN** — no automated multi-process worker test in CI |

---

## Notification rules enforcement

- **Load:** Persisted `notification_rules` merged with registry defaults (`effective-rule.ts`).
- **Disable:** Non-mandatory events finalize as **PROCESSED** with zero inbox rows when `enabled: false`.
- **Recipients:** Intersection of registry policy, `recipientRoles`, active account, permissions, preferences, and **live** `recipientMayViewEntity` at process time.
- **Priority / channels:** Rule `priority` and `deliveryChannels` applied before inbox insert and external queue.
- **Updates:** Optimistic concurrency (`version`), audit `notifications.rule.update`, step-up for disable / recipient role changes (`notifications:rules:manage`).

---

## Notification preferences

- Per-user `notification_preferences` with category/event toggles (in-app).
- API blocks disabling **security** category.
- Processor honors `staffPassesMandatoryPreferences` (mandatory events ignore opt-out).

---

## Transactional event integrity

- `emitNotificationEvent` supports MongoDB `session` for CRM/dining/CMS paths already wired.
- Integration: parent transaction abort → no event row; duplicate `deduplicationKey` → second insert rejected.
- Public `createOrder` emits post-insert with rollback on reservation link failure (existing conflict handling).

---

## Event registry and emit coverage

| Event area | Emit status | Notes |
|------------|-------------|-------|
| CRM enquiry create/assign/status/converted | **VERIFIED** | `enquiry-crm.ts`, public enquiry path |
| CRM follow-up due/overdue | **VERIFIED** | `notifications:reminders` |
| CRM follow-up assigned | **NOT REGISTERED** | No registry entry / hook |
| Dining reservation created | **VERIFIED** | Transactional in allocation service (public + admin) |
| Reservation cancel/reschedule/check-in/seat | **VERIFIED** | 09.1 hooks |
| Dining orders (public + staff + lifecycle) | **VERIFIED** | received / preparing / ready / completed / cancel |
| CMS submit / approve / changes / publish | **VERIFIED** | `website-content-cms.ts` |
| Staff access request / role / MFA | **VERIFIED** | existing hooks |
| Staff activate/deactivate | **VERIFIED** | `staff-admin.ts` |
| Security lockout / password reset / session revoke | **PARTIAL** | Registry entries exist; not every security path re-audited in 09.1 |
| Media health | **VERIFIED** | `runMediaHealthPreflight` |

---

## Processor, lease, retry

- **CLI:** `pnpm notifications:process` (`scripts/notification-processor.ts`).
- **API:** `POST /api/admin/notifications/process` with `Authorization: Bearer <PEACOCK_NOTIFICATION_PROCESSOR_SECRET>` (never exposed to client).
- **Lease:** `NOTIFICATION_WORKER_LEASE_MS` (60s), stale finalize requires matching `workerId`.
- **Scheduling (non-production):** Documented cron in `docs/HOSTINGER_KVM2_DEPLOY.md` §12 (`*/5` process, hourly reminders). `scheduleNotificationProcessing()` remains best-effort only.

---

## Inbox, bell, authorization

- Unread/summary/list/detail/mutations scoped to `recipientId`.
- Entity loss → redacted title/message and deep link (`entityAccessible: false`).
- Polling-based bell (not WebSocket).

---

## Admin UI (09.1)

| Surface | Status |
|---------|--------|
| Bell + dropdown + inbox | **COMPLETED** (prior + E2E smoke) |
| `/admin/notifications/preferences` | **COMPLETED** (editable categories) |
| `/admin/notifications/rules` | **COMPLETED** (OWNER edit w/ step-up) |
| Delivery / health | **READ** panels (prior phase) |
| Notification-specific responsive screenshot pack (1440→393, light/dark) | **NOT IMPLEMENTED** |

---

## Integration test matrix (notification-focused)

| # | Scenario | Status | File |
|---|----------|--------|------|
| 1 | Transactional persistence (rollback) | **PASS** | `notifications.integration.test.ts` |
| 2 | Duplicate deduplication key | **PASS** | same |
| 3 | Process → unique inbox rows | **PASS** | same |
| 4 | Stale worker finalize rejected | **PASS** | same |
| 5 | Disabled rule → no inbox | **PASS** | same |
| 6 | Role override → OWNER-only recipients | **PASS** | same |
| 7–23 | Broader matrix (cross-account, preference filter, concurrency workers, domain emits, etc.) | **PARTIAL / NOT IMPLEMENTED** | — |

---

## Playwright

- Full suite: **161 passed**, **2 skipped** (isolated Mongo + seeded E2E users).
- Notification spec: bell + summary API (**2 tests**) — not the full 27-step functional matrix from the Phase 09 spec.

---

## OpenAPI

- Paths catalog: `src/lib/openapi/notifications-admin-paths.ts` (summaries for inbox, summary, read-all, preferences, rules, delivery, health, process).
- **Gap:** Full request/response schemas per route not exhaustively documented.

---

## Previous-phase regression (targeted)

| Phase | Item | Status |
|-------|------|--------|
| 08 | Metric registry completeness | **PARTIAL** (unchanged) |
| 08 | Analytics responsive screenshots | **NOT RE-RUN** for notifications |
| 07 | MFA / revoked session on notification APIs | **PARTIAL** (pattern matches admin auth; no dedicated notification E2E) |
| 06 | 49 slot checks | **PASS** this session |
| 06 | Checksum baseline | **LIMITATION** (see gates) |
| 05 | Check-in-and-seat rollback integration | **NOT RE-RUN** in 09.1 |

---

## Files created or materially modified (09 / 09.1)

**Created:** `src/server/services/notifications/effective-rule.ts`, `notifications-preferences-workspace.tsx`, `notifications-rules-workspace.tsx`, this sign-off.

**Modified (functional):** `process.ts`, `recipients.ts`, `delivery.ts`, `inbox.ts`, `preferences.ts`, `rules` API, `event-registry.ts`, dining/CMS/media services, notification integration + E2E tests, preferences/rules pages.

**Incidental:** E2E screenshot PNGs updated by full Playwright run; `data/media-slot-verification.json` timestamp.

---

## Production deployment prerequisites (document only — not executed)

1. Run notification indexes on production (`pnpm db:indexes` subset in `src/lib/db/indexes.ts`).
2. Set `PEACOCK_NOTIFICATION_PROCESSOR_SECRET` in host env (e.g. `/etc/peacock/production.env`).
3. Enable cron/systemd per `docs/HOSTINGER_KVM2_DEPLOY.md` §12.
4. Monitor: pending event age, failed/dead events, last `notification_processor_state` heartbeat, log file `/var/log/peacock-notifications.log`.
5. Do **not** backfill historical notifications without owner approval.
6. Configure external providers before enabling non–IN_APP channels.

---

## Remaining limitations

- No durable in-process scheduler; production requires cron or authenticated POST worker.
- Integration matrix incomplete vs original 23+ scenarios; no verified simultaneous multi-worker test.
- Playwright notification workflows remain smoke-level.
- Dedicated notification UI responsive/a11y screenshot pack not captured.
- OpenAPI lacks full schemas for all notification endpoints.
- `crm.follow_up.assigned` and some security emits not fully traced.
- Approved historical JPEG checksum proof not automated in CI.

---

## Phase 10 readiness

Notification **foundation** and **in-app** staff experience are suitable to build on. Phase 10 deployment should assume **owner-activated** processor cron and explicit decision on external messaging.

---

## Development approval

**Status:** Approved for **staging / owner QA** with the limitations above explicitly tracked.