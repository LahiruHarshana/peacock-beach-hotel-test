/**
 * Non-production MongoDB backup/restore drill against the local replica set.
 * Requires `mongodump` and `mongorestore` on PATH.
 */
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI_TEST ?? "mongodb://127.0.0.1:27018/?replicaSet=rs0";
const sourceDb = process.env.MONGODB_DB ?? "peacock_beach_dev";
const restoreDb = `${sourceDb}_restore_drill`;

const collections = [
  "users",
  "room_enquiries",
  "notification_events",
  "notifications",
  "media_assets",
  "audit_logs",
];

async function counts(dbName: string) {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  const out: Record<string, number> = {};
  for (const name of collections) {
    try {
      out[name] = await db.collection(name).countDocuments();
    } catch {
      out[name] = 0;
    }
  }
  await client.close();
  return out;
}

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "peacock-drill-"));
  const t0 = Date.now();
  try {
    execSync(`mongodump --uri="${uri}" --db="${sourceDb}" --out="${dir}"`, { stdio: "inherit" });
    const dumpMs = Date.now() - t0;
    const t1 = Date.now();
    execSync(`mongorestore --uri="${uri}" --db="${restoreDb}" --drop "${join(dir, sourceDb)}"`, {
      stdio: "inherit",
    });
    const restoreMs = Date.now() - t1;
    const before = await counts(sourceDb);
    const after = await counts(restoreDb);
    const client = new MongoClient(uri);
    await client.connect();
    await client.db(restoreDb).dropDatabase();
    await client.close();
    console.log(
      JSON.stringify(
        {
          sourceDb,
          restoreDb,
          dumpMs,
          restoreMs,
          before,
          after,
          note: "Isolated drill only; not production data.",
        },
        null,
        2,
      ),
    );
  } catch (error) {
    console.error("Backup drill failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

void main();