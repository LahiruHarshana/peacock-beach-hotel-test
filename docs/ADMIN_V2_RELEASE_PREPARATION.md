# Admin V2 — Git Release Preparation

**Prepared:** 2026-12-08  
**Development status:** DEVELOPMENT **GO** (see `ADMIN_V2_RELEASE_CANDIDATE_FINAL_VERIFICATION.md`)  
**Automated actions:** None — owner executes Git, staging, and production.

---

## 1. Repository state

| Item | Value |
|------|--------|
| **Branch** | `main` (tracks `origin/main`) |
| **HEAD** | `3b34617ba3e851fd7c34d4c405f0bb955b3f387a` |
| **HEAD subject** | `done` |
| **HEAD author date** | 2026-12-08 14:14:00 +0530 |
| **Remote** | `origin` → `https://github.com/LahiruHarshana/peacock-beach-hotel-test.git` |
| **Sync** | In sync with `origin/main` (all Phase 10 work is **local uncommitted**) |
| **Staged** | Nothing staged |
| **Working tree** | **89 modified** tracked files, **39 untracked** paths |

**Diff scale (tracked):** ~1,082 insertions, ~144 deletions across application, tests, docs, lockfile, screenshots.

**Since RC verification gates:** No additional **functional** source changes beyond creating this preparation document.

---

## 2. Change classification

### Application source (release-required)

- **Notifications:** `effective-rule.ts`, `process.ts`, `recipients.ts`, `inbox.ts`, `delivery.ts`, `preferences.ts`, `rules.ts`, `event-registry.ts`, preferences/rules workspaces, admin notification pages, rules API, validation.
- **Dining:** `dining.ts` (transactional public order), `dining-operations.ts`, `dining-reservation-allocation.ts`, reservations API cleanup.
- **CRM / CMS / media:** `enquiry-crm.ts`, `website-content-cms.ts`, `media-dam.ts`.
- **Security / auth:** `auth.ts` (lockout notify), `staff-admin.ts`, session revoke route, `env.ts` (production test-DB guard), `mfa-crypto.ts` unchanged (still `STAFF_MFA_ENCRYPTION_KEY`).
- **Admin UI:** `admin-shell-layout.tsx`, `admin-sidebar.tsx`.
- **Analytics:** `metric-registry.ts`.
- **SEO utility:** `jsonld.ts` (non-public behavior; no media changes).

### Tests (release-required)

- `tests/integration/notifications.integration.test.ts`, `dining-check-in-seat-rollback.integration.test.ts`
- `tests/e2e/admin-notifications.spec.ts`, `admin-notifications-viewports.spec.ts`, `admin-reservation-workflows.spec.ts`, `global-setup.ts`
- `tests/unit/env-isolation.test.ts`
- `playwright.config.ts`

### Scripts & tooling (release-required)

- `scripts/notification-processor.ts` (HTTP cron trigger)
- `scripts/verify-env.ts`, `scripts/verify-original-media-checksums.ts`, `scripts/isolated-mongo-backup-drill.ts`
- `package.json`, `pnpm-lock.yaml` (includes `pnpm.overrides` for dompurify / cross-spawn)

### Documentation (release-required)

- Phase 09 sign-off, Phase 10 suite, `ADMIN_V2_FINAL_PRODUCT_SIGNOFF.md`, `ADMIN_V2_RELEASE_CANDIDATE_FINAL_VERIFICATION.md`, updated `HOSTINGER_KVM2_DEPLOY.md`, Phase 09 report note.

### Generated / incidental (review separately)

| Class | Paths | Recommendation |
|-------|--------|----------------|
| **E2E screenshot baselines** | `tests/e2e/screenshots/*.png` (restaurant, media, staff, **new** `notifications-*`) | **Include** if CI/visual regression relies on them; optional second commit titled `chore(e2e): refresh viewport screenshots` |
| **Verification artifact** | `data/media-slot-verification.json` (timestamp only) | Safe to include; documents last slot check |

### Not in working tree (protected)

- No changes under `public/**` original photographs, `src/app/[locale]/**`, or other protected public paths in this release scope.

---

## 3. Secret protection

| Check | Result |
|-------|--------|
| `pnpm scan-secrets` (1056 files) | **No blocked patterns** |
| `.gitignore` | `.env*` ignored (except committed `*.example`) |
| `.env.production.example` | Placeholders only (`REPLACE_*`, `GENERATE_*`); **do not** copy real secrets into repo |
| Committed Cloudinary cloud name in example | Public identifier `j2zrkybc` (not API secret) |

**Owner must not** `git add` `.env`, `.env.local`, `.env.production`, dumps, or backup archives.

---

## 4. Original website / media verification (this run)

```text
pnpm media:verify-slots          → Slots: 49, issues: 0
pnpm media:verify-original-checksums → verified: 51, missing: 0, mismatch: 0
```

- **Manifest date:** `data/existing-website-media-manifest.json` generated **2026-12-08** — **prospective** consistency check, not standalone historical preservation proof unless owner formally approves that manifest as baseline.

---

## 5. Release readiness (RC gate snapshot)

Recorded in `ADMIN_V2_RELEASE_CANDIDATE_FINAL_VERIFICATION.md` **before** this doc only:

| Gate | Result |
|------|--------|
| Unit | 99 passed, 51 skipped |
| Integration | **51 passed** |
| Playwright | **174 passed**, **2 skipped** |
| Isolated `pnpm build` | PASS |
| `pnpm mongo:backup-drill` | PASS (~947ms dump, ~391ms restore) |
| `pnpm audit --prod` | **2 moderate** (minimatch via `swagger-ui-react` on `/api-docs` only); **no critical/high in prod tree** |

### Remaining Playwright skips (2)

Typically **auth setup** projects when optional secondary role env vars are unset in a given run; impact **low** (primary OWNER authenticated suite passes). Conditional skips in specs when no notification row exists for cross-account probe.

### Rerun gates after commit (owner, on clean tree)

```bash
pnpm mongo:rs:start   # if not running
pnpm mongo:rs:verify && pnpm typecheck && pnpm lint && pnpm test
PEACOCK_RUN_INTEGRATION=1 MONGODB_URI_TEST='mongodb://127.0.0.1:27018/?replicaSet=rs0' pnpm test:integration
PEACOCK_USE_TEST_MONGO=1 MONGODB_URI_TEST='mongodb://127.0.0.1:27018/?replicaSet=rs0' MONGODB_DB=peacock_beach_dev pnpm build
PEACOCK_USE_TEST_MONGO=1 MONGODB_URI_TEST='mongodb://127.0.0.1:27018/?replicaSet=rs0' MONGODB_DB=peacock_beach_e2e pnpm build
CI=1 PLAYWRIGHT_PORT=3099 MONGODB_URI_TEST='mongodb://127.0.0.1:27018/?replicaSet=rs0' pnpm test:e2e
```

---

## 6. Recommended release scope (file inventory)

### Stage everything required (excluding optional screenshot-only commit)

```bash
cd /Users/lahiruharshanajayasinghe/Documents/peacock_Beach_Hotel-test

# Application + tests + scripts + lockfile + docs + examples
git add \
  .env.production.example \
  package.json pnpm-lock.yaml playwright.config.ts \
  scripts/notification-processor.ts scripts/verify-env.ts \
  scripts/verify-original-media-checksums.ts scripts/isolated-mongo-backup-drill.ts \
  src/ tests/ \
  docs/ADMIN_PHASE_09_PRODUCT_SIGNOFF.md \
  docs/ADMIN_PHASE_10_*.md \
  docs/ADMIN_V2_FINAL_PRODUCT_SIGNOFF.md \
  docs/ADMIN_V2_RELEASE_CANDIDATE_FINAL_VERIFICATION.md \
  docs/ADMIN_V2_RELEASE_PREPARATION.md \
  docs/ADMIN_UPGRADE_PHASE_09_NOTIFICATIONS_REPORT.md \
  docs/HOSTINGER_KVM2_DEPLOY.md \
  data/media-slot-verification.json

# Include screenshot baselines (recommended for CI parity)
git add tests/e2e/screenshots/
```

**Review before commit:**

```bash
git status
git diff --cached --stat
git diff --cached   # full patch review
```

### Recommended commit message

```text
Peacock Admin V2 — production release candidate (Phases 01–10)

Complete notification rule enforcement, processor lease recovery, transactional
public orders, security notification hooks, env production guards, expanded
integration/E2E coverage, media checksum tooling, and Phase 10 documentation.

Public website and original media unchanged. Production deploy not executed.
```

```bash
git commit -m "$(cat <<'EOF'
Peacock Admin V2 — production release candidate (Phases 01–10)

Complete notification rule enforcement, processor lease recovery, transactional
public orders, security notification hooks, env production guards, expanded
integration/E2E coverage, media checksum tooling, and Phase 10 documentation.

Public website and original media unchanged. Production deploy not executed.
EOF
)"
```

### Push and immutable tag

```bash
git push -u origin main

# Verify commit on GitHub matches local
git rev-parse HEAD

# Annotated release tag (suggested; no existing tags in repo)
git tag -a admin-v2.0.0-rc.1 -m "Peacock Admin V2 production release candidate — 2026-12-08"
git push origin admin-v2.0.0-rc.1
```

**Production deploy checkout (on server):**

```bash
git fetch --prune origin tag admin-v2.0.0-rc.1
git checkout admin-v2.0.0-rc.1
# Do not git pull after tagging an immutable revision
```

---

## 7. Staging deployment checklist (Hostinger KVM VPS)

From `docs/HOSTINGER_KVM2_DEPLOY.md` (evidence-based; adjust only if your server differs).

| Item | Requirement |
|------|-------------|
| **App user / path** | User `peacock`, app at `/var/www/peacock` |
| **Node.js** | **22.x** LTS (`node -v`) |
| **pnpm** | **10.18.2** (`corepack prepare pnpm@10.18.2 --activate`) |
| **Env file** | `/etc/peacock/production.env` or **staging** equivalent — never commit |
| **Staging MongoDB** | Separate DB name (e.g. `peacock_beach_staging`); replica set; **not** production URI in dev laptops |
| **Staging Cloudinary** | Separate folder/prefix or test cloud; placeholders in repo are not credentials |
| **Build** | `set -a && source /etc/peacock/staging.env && set +a` then `pnpm install --frozen-lockfile` and `pnpm build` **without** `CI=1` or `PEACOCK_USE_TEST_MONGO=1` |
| **Process** | systemd `peacock` unit: `next start --hostname 127.0.0.1 --port 3000` |
| **Nginx** | TLS termination, proxy to `127.0.0.1:3000`, rate limits on login/API |
| **Readiness** | `curl -fsS http://127.0.0.1:3000/api/ready` |
| **Notifications** | Cron as `peacock`: `pnpm notifications:process` every 5 min, `pnpm notifications:reminders` hourly — requires **running app** + `PEACOCK_NOTIFICATION_PROCESSOR_SECRET` in env |
| **Logs** | `/var/log/peacock-notifications.log` (create once, `chown peacock`) |
| **Backup** | Staging Atlas snapshot before index changes; optional `pnpm mongo:backup-drill` only on **local/isolated** Mongo |

**Staging soak:** Enable notification cron 24–48h; monitor `/admin/notifications/health`.

---

## 8. Production prerequisites (do not execute from dev)

1. Owner approves tag `admin-v2.0.0-rc.1` (or chosen name) after UAT on staging.
2. Atlas **backup** + restore drill to non-production.
3. Read-only preflight (`ADMIN_PHASE_10_DATABASE_PREFLIGHT.md`).
4. Approved `pnpm db:indexes` with `PEACOCK_ALLOW_PRODUCTION=1`.
5. Production env: `STAFF_MFA_ENCRYPTION_KEY`, `AUTH_SECRET`, `PEACOCK_NOTIFICATION_PROCESSOR_SECRET`, `PEACOCK_LEGACY_JWT_ALLOW=0`.
6. Build on server with **production** env only (no test Mongo flags).
7. Enable notification cron (**mandatory** for in-app notifications).
8. Runbook: `ADMIN_PHASE_10_PRODUCTION_DEPLOYMENT_RUNBOOK.md`.

**Not authorized here:** production DB writes, indexes, cron on production, session invalidation, media import apply.

---

## 9. Remaining limitations (release notes)

- Full 27-step notification Playwright matrix: **partial** (core flows + viewports).
- OpenAPI: full request/response schemas **partial**.
- Historical image proof: **December 8 manifest only** unless owner attests earlier baseline.
- Prod dependency audit: **2 moderate** (`swagger-ui-react` / api-docs).
- Atlas production backup/restore: **owner** execution required.

---

## 10. Owner approval checklist

- [ ] Review `git diff --cached` for unintended files.
- [ ] Confirm no `.env*` with secrets staged.
- [ ] Commit and push `main`.
- [ ] Create and push annotated tag.
- [ ] Deploy tag to **staging**; run readiness + E2E smoke manually if desired.
- [ ] Sign staging UAT.
- [ ] Schedule production window per deployment runbook.

**Production deployment decision:** OWNER only — **NOT EXECUTED** in this preparation.