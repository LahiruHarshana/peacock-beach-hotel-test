import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { resolveIsolatedTestDatabase } from "@/lib/security/test-database";
import { mongoSupportsMultiDocumentTransactions } from "@/lib/db/transaction";
import {
  approveDraft,
  createDraftFromLiveEntity,
  publishApprovedDraft,
  submitDraftForReview,
  updateContentDraft,
} from "@/server/services/website-content-cms";
import { getPublishSupport } from "@/lib/content/cms-publish-support";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";
const FIXTURE = `it-cms-${Date.now()}`;

function bootstrapEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    const parsed = parse(readFileSync(file, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
  const { uri, dbName } = resolveIsolatedTestDatabase(process.env.MONGODB_DB_TEST ? "ci" : "e2e");
  process.env.MONGODB_URI = process.env.MONGODB_URI_TEST ?? uri;
  process.env.MONGODB_DB = process.env.MONGODB_DB_TEST ?? dbName;
}

describe.skipIf(!runIntegration)("CMS content integration", () => {
  let client: MongoClient;
  let menuId: string;
  let draftId: string;
  let transactionsOk = false;
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapEnv();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    transactionsOk = await mongoSupportsMultiDocumentTransactions();
    const db = client.db(process.env.MONGODB_DB);
    const insert = await db.collection(COLLECTIONS.menuItems).insertOne({
      name: { en: `${FIXTURE} Dish`, ru: "" },
      description: { en: "Test", ru: "" },
      image: null,
      sortOrder: 999,
      published: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    menuId = String(insert.insertedId);
  });

  afterAll(async () => {
    if (!client) return;
    const db = client.db(process.env.MONGODB_DB);
    await db.collection(COLLECTIONS.websiteContentDrafts).deleteMany({ entityKey: `menu:${menuId}` });
    await db.collection(COLLECTIONS.websiteContentRevisions).deleteMany({ entityKey: `menu:${menuId}` });
    await db.collection(COLLECTIONS.menuItems).deleteOne({ _id: new ObjectId(menuId) });
    await client.close();
  });

  it("creates draft without mutating live menu item", async () => {
    const draft = await createDraftFromLiveEntity({
      entityKey: `menu:${menuId}`,
      actorId,
      role: "OWNER",
    });
    draftId = String(draft._id);
    const db = client.db(process.env.MONGODB_DB);
    const live = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuId) });
    expect(live?.name?.ru).toBe("");
    expect(getPublishSupport("menu_item", `menu:${menuId}`).canPublish).toBe(true);
  });

  it("updates draft text without touching live menu", async () => {
    const row = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(draftId) });
    if (!row) throw new Error("missing draft");
    const updated = await updateContentDraft({
      id: draftId,
      actorId,
      expectedVersion: row.version,
      mediaFields: row.mediaFields as never,
      translationFields: { name: { en: `${FIXTURE} Dish`, ru: "Тестовое блюдо" } },
    });
    expect(updated?.status).toBe("DRAFT");
    const live = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuId) });
    expect(live?.name?.ru).toBe("");
  });

  it("invalidates approval when edited after approve", async () => {
    await submitDraftForReview(draftId, actorId);
    await approveDraft(draftId, actorId);
    const approved = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(draftId) });
    const changed = await updateContentDraft({
      id: draftId,
      actorId,
      expectedVersion: approved!.version,
      mediaFields: approved!.mediaFields as never,
      translationFields: { name: { en: `${FIXTURE} Dish`, ru: "Изменено" } },
    });
    expect(changed?.status).toBe("DRAFT");
  });

  it.skipIf(!transactionsOk)("publishes approved draft transactionally", async () => {
    const fresh = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(draftId) });
    if (!fresh) throw new Error("missing draft");
    await submitDraftForReview(draftId, actorId);
    await approveDraft(draftId, actorId);
    await publishApprovedDraft({ id: draftId, actorId, role: "OWNER" });
    const live = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(menuId) });
    expect(live?.name?.ru).toBe("Тестовое блюдо");
    const revCount = await client.db(process.env.MONGODB_DB!).collection(COLLECTIONS.websiteContentRevisions).countDocuments({ entityKey: `menu:${menuId}` });
    expect(revCount).toBeGreaterThan(0);
  });
});