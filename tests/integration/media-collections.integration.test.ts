import { MongoClient } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { createMediaCollection, deleteMediaCollection } from "@/server/repositories/media-collections";
import { DomainError } from "@/lib/errors/api";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Media collections integration", () => {
  let client: MongoClient;

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.close();
  });

  it("creates custom collection with unique slug", async () => {
    const name = `QA Collection ${Date.now()}`;
    const created = await createMediaCollection({ name, actorId: "test" });
    expect(created.slug).toMatch(/qa-collection/);
    await expect(createMediaCollection({ name, actorId: "test" })).rejects.toThrow(DomainError);
    await deleteMediaCollection({ id: String(created._id), version: created.version });
  });
});