import { MongoClient, ObjectId, type Db } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { resolveIsolatedTestDatabase } from "@/lib/security/test-database";

const DEFAULT_RS_URI = "mongodb://127.0.0.1:27018/?replicaSet=rs0";

export function e2eDatabaseTarget() {
  if (!process.env.MONGODB_URI_TEST) {
    process.env.MONGODB_URI_TEST = DEFAULT_RS_URI;
  }
  return resolveIsolatedTestDatabase("e2e");
}

export async function withE2eDb<T>(fn: (db: Db, client: MongoClient) => Promise<T>): Promise<T> {
  const { uri, dbName } = e2eDatabaseTarget();
  const client = new MongoClient(uri);
  await client.connect();
  try {
    return await fn(client.db(dbName), client);
  } finally {
    await client.close();
  }
}

export async function seedMenuItemFixture(fixture: string) {
  return withE2eDb(async (db) => {
    const insert = await db.collection(COLLECTIONS.menuItems).insertOne({
      name: { en: `${fixture} Dish`, ru: "Старое" },
      description: { en: "E2E fixture", ru: "" },
      image: null,
      sortOrder: 9999,
      published: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return String(insert.insertedId);
  });
}

export async function cleanupMenuFixture(menuId: string, entityKey: string) {
  await withE2eDb(async (db) => {
    await db.collection(COLLECTIONS.websiteContentDrafts).deleteMany({ entityKey });
    await db.collection(COLLECTIONS.websiteContentRevisions).deleteMany({ entityKey });
    if (ObjectId.isValid(menuId)) {
      await db.collection(COLLECTIONS.menuItems).deleteOne({ _id: new ObjectId(menuId) });
    }
  });
}

export async function readLiveMenuRu(menuId: string) {
  return withE2eDb(async (db) => {
    const row = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuId) });
    return row?.name?.ru as string | undefined;
  });
}