import { MongoClient, ObjectId } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COLLECTIONS } from "@/lib/db/collections";
import { bootstrapIntegrationEnv, requireReplicaSetTransactions } from "./lib/bootstrap";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";
import { computeComparison } from "@/lib/analytics/comparison";

const runIntegration = process.env.PEACOCK_RUN_INTEGRATION === "1";

describe.skipIf(!runIntegration)("Analytics integration", () => {
  let client: MongoClient;

  beforeAll(async () => {
    bootstrapIntegrationEnv();
    await requireReplicaSetTransactions();
    client = new MongoClient(process.env.MONGODB_URI!);
    await client.connect();
    const db = client.db(process.env.MONGODB_DB);
    const day = "2026-03-10";
    await db.collection(COLLECTIONS.roomEnquiries).insertMany([
      {
        _id: new ObjectId(),
        code: "AN-1",
        channel: "whatsapp",
        createdAt: new Date(`${day}T08:00:00.000Z`),
        crm: { status: "NEW" },
      },
      {
        _id: new ObjectId(),
        code: "AN-2",
        channel: "telegram",
        createdAt: new Date(`${day}T09:00:00.000Z`),
        crm: { status: "CONVERTED" },
      },
    ]);
  });

  afterAll(async () => {
    await client.db(process.env.MONGODB_DB).collection(COLLECTIONS.roomEnquiries).deleteMany({ code: { $in: ["AN-1", "AN-2"] } });
    await client.close();
  });

  it("aggregates enquiries for Colombo date range and comparison", async () => {
    const range = normalizeAnalyticsRange({ preset: "custom", from: "2026-03-10", to: "2026-03-10", compare: true });
    expect(range.compareFrom).toBe("2026-03-09");
    const snapshot = await loadEnquiryReports(range.from, range.to);
    expect(snapshot.totalNonSpam).toBeGreaterThanOrEqual(2);
    expect(snapshot.converted).toBeGreaterThanOrEqual(1);
    expect(snapshot.conversionRate).not.toBeNull();
    const previous = await loadEnquiryReports(range.compareFrom!, range.compareTo!);
    const delta = computeComparison(snapshot.totalNonSpam, previous.totalNonSpam);
    expect(Number.isFinite(delta.percent ?? 0) || delta.percent === null).toBe(true);
  });
});