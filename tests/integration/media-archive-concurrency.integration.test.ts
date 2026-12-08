import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { archiveMediaAsset } from "@/server/services/media-dam";
import { assertRegisteredMediaActiveForReference } from "@/lib/media/media-reference-guard";
import { DomainError } from "@/lib/errors/api";
import { runDiningTransaction } from "@/lib/dining/dining-transaction";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Media archive vs content concurrency", () => {
  let client: MongoClient;
  const actorId = new ObjectId().toString();

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.close();
  });

  it("rejects attaching archived media in a transaction", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const publicId = `peacock-test/media/it-arch-${Date.now()}`;
    await db.collection(COLLECTIONS.mediaAssets).insertOne({
      publicId,
      resourceType: "image",
      archiveStatus: "ARCHIVED",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      runDiningTransaction(async ({ session }) => assertRegisteredMediaActiveForReference([publicId], { session })),
    ).rejects.toThrow(DomainError);
    await db.collection(COLLECTIONS.mediaAssets).deleteOne({ publicId });
  });

  it("blocks archive when a room references the asset", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const publicId = `peacock-test/media/it-ref-${Date.now()}`;
    const inserted = await db.collection(COLLECTIONS.mediaAssets).insertOne({
      publicId,
      resourceType: "image",
      archiveStatus: "ACTIVE",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await db.collection(COLLECTIONS.rooms).insertOne({
      slug: `it-room-${Date.now()}`,
      images: [{ publicId, alt: { en: "x", ru: "x" }, order: 0 }],
      status: "DRAFT",
      version: 1,
    });
    await expect(
      archiveMediaAsset({ id: String(inserted.insertedId), version: 1, actorId }),
    ).rejects.toThrow(DomainError);
    await db.collection(COLLECTIONS.mediaAssets).deleteOne({ _id: inserted.insertedId });
    await db.collection(COLLECTIONS.rooms).deleteMany({ "images.publicId": publicId });
  });
});