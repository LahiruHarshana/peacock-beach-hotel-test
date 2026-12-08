# Isolated MongoDB replica set (local QA)

Use this environment for **integration tests** and **transaction verification**. It does not replace production or the default standalone instance on port **27017**.

## Option A — Homebrew MongoDB (no Docker)

```bash
pnpm mongo:rs:start    # port 27018, data under .mongodb-rs-test/
pnpm mongo:rs:verify   # must report multiDocumentTransactions: true
```

Stop:

```bash
pnpm mongo:rs:stop
```

Set in `.env.local` (do not commit secrets):

```bash
MONGODB_URI_TEST=mongodb://127.0.0.1:27018/?replicaSet=rs0
MONGODB_DB_TEST=peacock_beach_ci
```

Run integration tests:

```bash
PEACOCK_RUN_INTEGRATION=1 pnpm test:integration
```

## Option B — Docker Compose

```bash
docker compose -f docker-compose.test-mongo.yml up -d
docker compose -f docker-compose.test-mongo.yml exec mongo-rs-test mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

Use:

```bash
MONGODB_URI_TEST=mongodb://127.0.0.1:27018/?replicaSet=rs0
```

## Isolation

- Separate **port** (27018) and **dbpath** (`.mongodb-rs-test/`) from standalone 27017.
- `assertSafeTestDatabase` requires `*_ci`, `*_e2e`, or authorized staging names.
- Do not point `MONGODB_URI_TEST` at production.

## Playwright note

E2E continues to use `peacock_beach_e2e` on the URI configured in `playwright.config.ts` webServer env (standalone is fine for auth-only flows). Transaction integration uses the replica set URI above.