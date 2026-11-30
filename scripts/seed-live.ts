import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EJSON } from "bson";
import { MongoClient } from "mongodb";
import { DATABASE_NAMES } from "../src/lib/security/database-target";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const seedDir = resolve(scriptDir, "seed-live");
const LOCAL_URI = "mongodb://127.0.0.1:27017/peacock_beach_dev";

function targetUri(): string {
  const uri = process.env.SEED_TARGET_URI ?? LOCAL_URI;
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost):27017\/peacock_beach_dev(\?.*)?$/.test(uri)) {
    throw new Error(`This seed only writes to ${LOCAL_URI}.`);
  }
  return uri;
}

async function main() {
  const manifest = JSON.parse(readFileSync(resolve(seedDir, "manifest.json"), "utf8")) as {
    database?: string;
  };
  if (manifest.database !== DATABASE_NAMES.development) {
    throw new Error(`Seed data must come from ${DATABASE_NAMES.development}.`);
  }
  const files = readdirSync(seedDir)
    .filter((name) => name.endsWith(".json") && name !== "manifest.json")
    .sort();
  if (files.length === 0) throw new Error("No collection files in scripts/seed-live.");

  const client = new MongoClient(targetUri(), { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  try {
    const db = client.db(DATABASE_NAMES.development);
    const seeded = new Set(files.map((file) => file.replace(/\.json$/, "")));
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    for (const entry of existing) {
      if (!entry.name || entry.name.startsWith("system.") || seeded.has(entry.name)) continue;
      await db.collection(entry.name).drop();
    }
    const counts: string[] = [];
    for (const file of files) {
      const name = file.replace(/\.json$/, "");
      const docs = EJSON.parse(readFileSync(resolve(seedDir, file), "utf8")) as Record<string, unknown>[];
      if (!Array.isArray(docs)) throw new Error(`${file} is not a document list.`);
      const collection = db.collection(name);
      await collection.deleteMany({});
      if (docs.length > 0) await collection.insertMany(docs);
      counts.push(`${name}: ${docs.length}`);
    }
    console.log(`Seeded ${DATABASE_NAMES.development} on 127.0.0.1: ${counts.join(", ")}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
