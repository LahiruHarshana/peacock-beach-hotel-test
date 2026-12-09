import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import { MENU_CATALOG_ITEMS } from "../src/lib/dining/menu-catalog";
import { assertDatabaseAlignment, DATABASE_NAMES } from "../src/lib/security/database-target";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");

function loadEnv() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  const uri = parsed.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required.");
  const dbName = parsed.MONGODB_DB_NAME ?? DATABASE_NAMES.development;
  if (dbName !== DATABASE_NAMES.development) {
    throw new Error(`Menu seed must target ${DATABASE_NAMES.development} (got ${dbName}).`);
  }
  assertDatabaseAlignment(uri, dbName);
  return { uri, dbName };
}

async function main() {
  const { uri, dbName } = loadEnv();
  const now = new Date();
  const documents = MENU_CATALOG_ITEMS.map((item) => ({
    _id: new ObjectId(),
    name: item.name,
    description: item.description,
    price: item.price,
    currency: item.currency,
    category: item.category,
    published: true,
    orderable: true,
    sortOrder: item.sortOrder,
    optionGroups: [] as [],
    version: 1,
    createdAt: now,
    updatedAt: now,
  }));

  const client = new MongoClient(uri);
  await client.connect();
  const collection = client.db(dbName).collection(COLLECTIONS.menuItems);
  const deleted = await collection.deleteMany({});
  const insert = await collection.insertMany(documents);
  await client.close();

  console.log(
    `Menu seed complete on ${dbName}: removed ${deleted.deletedCount} item(s), inserted ${insert.insertedCount} item(s).`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});