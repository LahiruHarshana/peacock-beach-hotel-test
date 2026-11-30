import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import { EJSON } from "bson";
import { MongoClient } from "mongodb";
import { DATABASE_NAMES } from "../src/lib/security/database-target";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");
const outDir = resolve(scriptDir, "seed-live");

function liveUri(): { uri: string; dbName: string } {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  const uri = parsed.MONGODB_URI ?? "";
  const dbName = parsed.MONGODB_DB ?? "";
  if (!uri || !dbName) throw new Error("MONGODB_URI and MONGODB_DB are required in the live env file.");
  if (dbName !== DATABASE_NAMES.development) {
    throw new Error(`Refusing to export ${dbName}. The live app database is ${DATABASE_NAMES.development}.`);
  }
  if (/127\.0\.0\.1|localhost/i.test(uri)) {
    throw new Error("Refusing to export the local database. The source must be the live database.");
  }
  return { uri, dbName };
}

async function main() {
  const { uri, dbName } = liveUri();
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const listed = await db.listCollections({}, { nameOnly: true }).toArray();
    const names = listed
      .map((entry) => entry.name)
      .filter((name) => name && !name.startsWith("system."))
      .sort();
    mkdirSync(outDir, { recursive: true });
    const counts: Record<string, number> = {};
    for (const name of names) {
      const docs = await db.collection(name).find({}).toArray();
      counts[name] = docs.length;
      writeFileSync(resolve(outDir, `${name}.json`), `${EJSON.stringify(docs, undefined, 2)}\n`);
    }
    writeFileSync(
      resolve(outDir, "manifest.json"),
      `${JSON.stringify({ database: dbName, collections: counts }, null, 2)}\n`,
    );
    const summary = names.map((name) => `${name}: ${counts[name]}`).join(", ");
    console.log(`Exported ${dbName} (${names.length} collections): ${summary}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
