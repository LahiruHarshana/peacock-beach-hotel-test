import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { archiveMediaAsset } from "@/server/services/media-dam";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Media archive integration", () => {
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

  it("rejects archiving protected website assets", async () => {
    const db = client.db(process.env.MONGODB_DB);
    const publicId = `peacock-test/media/it-protected-${Date.now()}`;
    const inserted = await db.collection(COLLECTIONS.mediaAssets).insertOne({
      publicId,
      resourceType: "image",
      isProtected: true,
      isExistingWebsiteAsset: true,
      archiveStatus: "ACTIVE",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await expect(
      archiveMediaAsset({ id: String(inserted.insertedId), version: 1, actorId }),
    ).rejects.toThrow(DomainError);
    await db.collection(COLLECTIONS.mediaAssets).deleteOne({ _id: inserted.insertedId });
  });
});