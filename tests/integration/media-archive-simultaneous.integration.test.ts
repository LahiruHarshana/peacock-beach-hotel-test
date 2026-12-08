import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { archiveMediaAsset } from "@/server/services/media-dam";
import { assertRegisteredMediaActiveForReference } from "@/lib/media/media-reference-guard";
import { runDiningTransaction } from "@/lib/dining/dining-transaction";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Simultaneous archive vs reference claim", () => {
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

  async function runRace() {
    const db = client.db(process.env.MONGODB_DB);
    const publicId = `peacock-test/media/it-race-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const slug = `it-race-room-${Date.now()}`;
    const inserted = await db.collection(COLLECTIONS.mediaAssets).insertOne({
      publicId,
      resourceType: "image",
      archiveStatus: "ACTIVE",
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const assetId = String(inserted.insertedId);

    const archiveOp = archiveMediaAsset({ id: assetId, version: 1, actorId });
    const attachOp = runDiningTransaction(async ({ session }) => {
      await assertRegisteredMediaActiveForReference([publicId], { session });
      await db.collection(COLLECTIONS.rooms).insertOne(
        {
          slug,
          images: [{ publicId, alt: { en: "race", ru: "race" }, order: 0 }],
          status: "DRAFT",
          version: 1,
        },
        { session },
      );
    });

    const [archiveResult, attachResult] = await Promise.allSettled([archiveOp, attachOp]);

    const asset = await db.collection(COLLECTIONS.mediaAssets).findOne({ _id: inserted.insertedId });
    const room = await db.collection(COLLECTIONS.rooms).findOne({ slug });

    try {
      const archiveOk = archiveResult.status === "fulfilled";
      const attachOk = attachResult.status === "fulfilled";
      expect(archiveOk !== attachOk).toBe(true);

      if (archiveOk) {
        expect(asset?.archiveStatus).toBe("ARCHIVED");
        expect(room).toBeNull();
      } else {
        expect(asset?.archiveStatus).not.toBe("ARCHIVED");
        expect(room?.images?.[0]?.publicId).toBe(publicId);
      }
    } finally {
      await db.collection(COLLECTIONS.mediaAssets).deleteOne({ _id: inserted.insertedId });
      await db.collection(COLLECTIONS.rooms).deleteMany({ slug });
    }
  }

  it("archive vs room attach: exactly one wins", async () => {
    await runRace();
  });

  it("archive vs room attach (repeat): exactly one wins", async () => {
    await runRace();
  });
});