# Phase 10 — Rollback & Recovery Runbook

## Application rollback

1. `cd /var/www/peacock && git checkout <previous-tag>`.
2. `pnpm install --frozen-lockfile && pnpm build` (production env, no test Mongo flags).
3. `sudo systemctl restart peacock`.
4. Verify `/api/ready` and public homepage.

**Limitation:** Application rollback does **not** undo MongoDB writes or index creations.

## Failed index migration

1. Stop notification cron (prevent processor errors on missing indexes).
2. Assess MongoDB error logs; drop only **newly added** indexes if safe and approved.
3. Restore from pre-migration snapshot if unique index creation failed mid-way.

## Authentication / MFA failure

1. Confirm `STAFF_MFA_ENCRYPTION_KEY` matches the key used to encrypt stored MFA secrets.
2. If key lost — **stop** — follow owner MFA recovery procedure (no hidden admin backdoor).
3. Use Atlas/console to unlock OWNER account only with owner approval.

## Notification processing failure

1. Disable cron temporarily.
2. Inspect `notification_events` for stuck `PROCESSING` (lease recovery fixed in 10 — redeploy fixes forward).
3. Re-run processor with secret after fix; do not delete unprocessed events without policy.

## Media / public regression

1. Roll back application first.
2. Do **not** run `media:import-existing:apply` to “fix” site.
3. Compare `pnpm media:verify-slots` and `pnpm media:verify-original-checksums` on known-good tag.

## Reservation allocation incidents

1. Pause staff seating operations if inconsistent states reported.
2. Run allocation reconcile dry-run tooling (Phase 05 docs).
3. Apply reconcile only with owner approval.

## Backup restore

1. Restore MongoDB snapshot to **staging** first; validate admin modules.
2. Never restore test/e2e database into production.
3. Document RPO/RTO targets in owner ops plan (not verified this pass).