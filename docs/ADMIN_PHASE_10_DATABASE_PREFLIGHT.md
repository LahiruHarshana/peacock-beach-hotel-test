# Phase 10 — Database Production Preflight

**Do not execute on production from development.** Read-only planning document.

## Prerequisites

- MongoDB **replica set** (transactions required for dining allocation, CRM, notifications, staff security).
- Application boot verifies connectivity via `/api/ready`.

## Index inventory

Authoritative list: `src/lib/db/indexes.ts` (`pnpm db:indexes` with `PEACOCK_ALLOW_PRODUCTION=1` only after owner approval).

### Notification-critical indexes (subset)

- `notification_events`: deduplication key, processing status + claim timing (see indexes file tail).
- `notifications`: unique `eventId + recipientId`.
- `notification_preferences`, `notification_rules`, `notification_processor_state`, `notification_delivery_attempts`.

### Operational indexes (subset)

- `staff_sessions.expiresAt` TTL.
- `dining_table_sessions` partial unique ACTIVE per table.
- `dining_orders.staffIdempotencyKey` sparse unique.
- `media_assets.publicId` unique.

## Pre-migration read-only checks (recommended)

1. `db.users.aggregate` duplicate `emailNormalized`.
2. `dining_orders` duplicate `staffIdempotencyKey` (non-null).
3. `notification_events` stuck `PROCESSING` with future `claimedUntil`.
4. Reservation allocation conflicts — dining reconcile dry-run (existing scripts/docs Phase 05).
5. Media slot registry vs DAM — `pnpm media:verify-slots`.

## Legacy data

Unique indexes may fail if historical duplicates exist. Resolve conflicts **before** index creation; do not drop collections.

## Test isolation guard

`getEnv()` prefers `MONGODB_URI_TEST` when `PEACOCK_USE_TEST_MONGO=1` or `CI=1` — production deploy must **not** set these flags.