import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import { assertNamedEnvironment } from "../src/lib/security/database-target";
import menuItems from "./seed-menu/menu-items.json";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");

type SeedMenuItem = {
  _id: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  [key: string]: unknown;
};

function loadEnv() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  const environment = parsed.PEACOCK_ENV === "production" ? "production" : "development";
  if (environment === "production" && process.env.PEACOCK_ALLOW_PRODUCTION !== "1") {
    throw new Error("Refusing to seed a production database without PEACOCK_ALLOW_PRODUCTION=1.");
  }
  const uri = parsed.MONGODB_URI;
  const dbName = parsed.MONGODB_DB;
  if (!uri || !dbName) throw new Error("MONGODB_URI and MONGODB_DB are required.");
  if (environment !== "production") assertNamedEnvironment("development", uri, dbName);
  return { uri, dbName };
}

function revive(item: SeedMenuItem) {
  const { _id, createdAt, updatedAt, ...rest } = item;
  if (!ObjectId.isValid(_id)) throw new Error(`Invalid menu item id ${_id}`);
  return {
    _id: new ObjectId(_id),
    ...rest,
    createdAt: createdAt ? new Date(createdAt) : new Date(),
    updatedAt: updatedAt ? new Date(updatedAt) : new Date(),
  };
}

async function main() {
  const { uri, dbName } = loadEnv();
  const documents = (menuItems as SeedMenuItem[]).map(revive);
  const client = new MongoClient(uri);
  await client.connect();
  const collection = client.db(dbName).collection(COLLECTIONS.menuItems);
  let upserted = 0;
  let matched = 0;
  for (const doc of documents) {
    const { _id, ...fields } = doc;
    const result = await collection.updateOne({ _id }, { $set: fields }, { upsert: true });
    if (result.upsertedCount > 0) upserted += 1;
    else matched += result.matchedCount;
  }
  await client.close();
  console.log(`Menu seed complete on ${dbName}: ${documents.length} items (${upserted} inserted, ${matched} updated).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
