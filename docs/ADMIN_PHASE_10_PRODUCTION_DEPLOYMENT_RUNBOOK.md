# Phase 10 — Production Deployment Runbook

**Owner-executable. Do not run from agent/automation without explicit approval.**

Infrastructure baseline: `docs/HOSTINGER_KVM2_DEPLOY.md`.

## 1. Pre-flight (read-only)

- [ ] Release candidate approved (`ADMIN_V2_FINAL_PRODUCT_SIGNOFF.md`).
- [ ] `/etc/peacock/production.env` complete (see `.env.production.example`).
- [ ] `AUTH_SECRET` ≥ 32 chars, not placeholder.
- [ ] `STAFF_MFA_ENCRYPTION_KEY` (32-byte base64) — **authoritative** MFA key (`src/lib/staff/mfa-crypto.ts`). Not derivable from `AUTH_SECRET` in production.
- [ ] `PEACOCK_NOTIFICATION_PROCESSOR_SECRET` set (strong random).
- [ ] `PEACOCK_LEGACY_JWT_ALLOW=0` for cutover target.
- [ ] MongoDB replica set reachable from VPS.
- [ ] Atlas IP allowlist / user scoped to `peacock_beach_prod`.

## 2. Backup (required before writes)

- [ ] MongoDB Atlas snapshot or `mongodump` to encrypted storage.
- [ ] Export `/etc/peacock/production.env` to secure vault (not git).
- [ ] Note Cloudinary account; no bulk delete operations.
- [ ] Git tag release commit.

## 3. Database (owner approval each step)

- [ ] Run duplicate/conflict preflight (`ADMIN_PHASE_10_DATABASE_PREFLIGHT.md`).
- [ ] `pnpm db:indexes` with `PEACOCK_ENV_FILE=/etc/peacock/production.env` `PEACOCK_ALLOW_PRODUCTION=1`.
- [ ] Dining allocation reconcile **dry-run** if upgrading from legacy reservations.

## 4. Build & deploy application

As `peacock` on server (from HOSTINGER doc §11):

```bash
cd /var/www/peacock
git fetch --prune origin tag <release-tag>
git checkout <release-tag>
# Do not `git pull` after checking out an immutable tag.
pnpm install --frozen-lockfile
set -a && source /etc/peacock/production.env && set +a
export NODE_OPTIONS=--max-old-space-size=2048
# Build against PRODUCTION data — do NOT set PEACOCK_USE_TEST_MONGO or CI=1
pnpm build
sudo systemctl restart peacock
curl -fsS http://127.0.0.1:3000/api/ready
```

## 5. Staff authentication cutover

- [ ] Communicate re-login after deploy if `tokenVersion` or MFA policy changes.
- [ ] Verify OWNER login + MFA.
- [ ] Spot-check demoted role cannot access former modules.

## 6. Notification worker (**mandatory** when in-app notifications are in release scope)

In-app notifications are **not** processed inside the Next.js web process. Enable cron on staging before production (HOSTINGER §12):

```cron
*/5 * * * * cd /var/www/peacock && set -a && . /etc/peacock/production.env && set +a && /usr/bin/pnpm notifications:process >> /var/log/peacock-notifications.log 2>&1
15 * * * * cd /var/www/peacock && set -a && . /etc/peacock/production.env && set +a && /usr/bin/pnpm notifications:reminders >> /var/log/peacock-notifications.log 2>&1
```

Verify:

```bash
curl -fsS -H "Authorization: Bearer $PEACOCK_NOTIFICATION_PROCESSOR_SECRET" \
  -X POST http://127.0.0.1:3000/api/admin/notifications/process
```

## 7. Post-deploy verification

- [ ] Public EN/RU home, rooms, restaurant, enquiry form (no visual regression).
- [ ] Admin login, CRM enquiry list, dining floor plan, media library.
- [ ] `/admin/notifications/health` pending queue age acceptable.
- [ ] `pnpm media:verify-slots` on release checkout (optional on server if repo present).

## 8. Sign-off

- [ ] Owner production sign-off recorded.