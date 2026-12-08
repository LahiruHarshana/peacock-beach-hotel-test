# Phase 09 — Notification Management System

**Status:** Development implementation **COMPLETED** (core); runtime verification **PARTIAL** (see gates below).  
**Public website / media:** No protected public paths modified.  
**Phase 10:** Not started.

## Executive summary

Peacock Admin V2 now includes a centralized, event-driven **in-app** notification system: durable `notification_events`, recipient resolution, inbox APIs, header bell with polling, `/admin/notifications` workspace, preferences/rules/delivery/health admin pages, domain hooks (CRM, dining, CMS, staff/security), and a CLI/cron-compatible processor (`pnpm notifications:process`).

External email/SMS/WhatsApp/Telegram/push remain **NOT_CONFIGURED** (readiness flags only). No public tracking or notification scripts were added.

## Architecture

```text
Domain mutation → notification_events (PENDING)
  → processor claim (lease) → recipients + rules/preferences
  → notifications (inbox, unique eventId+recipientId)
  → optional notification_delivery_attempts (external channels skipped/not configured)
```

**Collections:** `notification_events`, `notifications`, `notification_preferences`, `notification_rules`, `notification_delivery_attempts`, `notification_processor_state`.

**Processing:** `processNotificationBatch` — atomic claims, lease expiry, retries/backoff, unique inbox rows. Manual worker: `scripts/notification-processor.ts` or `POST /api/admin/notifications/process` with `Authorization: Bearer $PEACOCK_NOTIFICATION_PROCESSOR_SECRET`.

**Inline flush:** `scheduleNotificationProcessing()` (request-scoped microtask; not a durable scheduler).

## Permissions

| Permission | Typical roles |
|------------|---------------|
| `notifications:read-own` | All staff roles |
| `notifications:preferences:write-own` | All staff roles |
| `notifications:rules:read` / `manage` | OWNER |
| `notifications:delivery:read` / `retry` | OWNER |
| `notifications:system:read` | OWNER |

Notification access does **not** grant underlying entity access; deep links are redacted when permissions are lost.

## Event registry (implemented)

Registered types include: `crm.enquiry.*`, `crm.follow_up.*`, `dining.reservation.*`, `dining.order.*`, `content.draft.*`, `staff.access_request.*`, `security.*`, `media.health.issue` (media emit hooks: **NOT_IMPLEMENTED** in domain services yet).

## Domain integration

| Module | Status |
|--------|--------|
| Guest enquiry (public create) | **COMPLETED** |
| Enquiry assign / status | **COMPLETED** (transactional emit where applicable) |
| Dining reservation create (admin) | **COMPLETED** |
| Dining order received / ready | **COMPLETED** |
| CMS draft submit | **COMPLETED** |
| CMS approve → author notify | **PARTIAL** (registry entry; approve path emit **NOT_IMPLEMENTED**) |
| Staff access request create/decide | **COMPLETED** |
| Role change / MFA enable/disable | **COMPLETED** |
| Reservation cancel/check-in | **NOT_IMPLEMENTED** |
| Media health | **NOT_IMPLEMENTED** |
| Follow-up reminders | **COMPLETED** (`pnpm notifications:reminders`) |

## UI

| Surface | Status |
|---------|--------|
| Header bell + dropdown | **COMPLETED** |
| `/admin/notifications` inbox | **COMPLETED** |
| Preferences / rules / delivery / health | **PARTIAL** (functional read panels; limited edit UX for rules/preferences) |
| Responsive screenshot pack | **NOT_IMPLEMENTED** |

## External delivery

| Channel | State |
|---------|--------|
| IN_APP | **VERIFIED_CONNECTED** (processor + inbox) |
| EMAIL | **NOT_CONFIGURED** |
| SMS / WhatsApp / Telegram | **NOT_CONFIGURED** |
| PUSH | **NOT_IMPLEMENTED** |

## Verification (this session)

| Gate | Result |
|------|--------|
| `pnpm typecheck` | **Pass** |
| `pnpm lint` | **Pass** |
| `pnpm test` (unit) | **89 passed**, 44 skipped |
| `pnpm test:integration` (full) | **44 passed** (includes 4 notification scenarios) |
| `pnpm build:isolated` | **UNVERIFIED** this session (run locally with test Mongo) |
| Full Playwright / E2E notification workflows | **PARTIAL** (`admin-notifications.spec.ts` — 2 smoke tests; full synthetic workflow list **NOT IMPLEMENTED**) |
| `media:verify-slots` | **UNVERIFIED** this session |
| Phase 08 regression close-out | **NOT_IMPLEMENTED** in this pass |

## Production prerequisites

1. Create notification indexes on production (`pnpm db:indexes` or documented subset from `src/lib/db/indexes.ts`).
2. Deploy processor on a schedule (Coolify cron, systemd, or authenticated POST) with `PEACOCK_NOTIFICATION_PROCESSOR_SECRET`.
3. Optional: configure `PEACOCK_TRANSACTIONAL_EMAIL_*` before enabling email delivery adapters.
4. Do **not** backfill historical domain activity into inboxes without owner policy.

## Remaining limitations

- No durable always-on worker in the Next.js process (by design).
- Rule overrides in DB do not yet re-filter recipients at process time (registry policies used; rules UI is primarily catalog + stored overrides).
- Media and additional dining/CMS lifecycle events need further hooks.
- Full E2E matrix (23 scenarios in spec) and responsive QA not completed.
- Phase 08.1 regression items (metric registry completion, analytics responsive shots) not re-run here.

## Development sign-off

Core notification infrastructure and in-app staff experience are **ready for owner review** on isolated MongoDB. External messaging and production worker activation remain **owner-controlled**.

**Phase 10 readiness:** Notification foundation in place; production worker deployment and optional providers are prerequisites before Phase 10 deployment sign-off.