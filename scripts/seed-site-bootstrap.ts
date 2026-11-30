/**
 * Lightweight dev bootstrap: site settings (incl. WhatsApp), published demo rooms,
 * and indexes — no Cloudinary upload required.
 */
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import type { SiteSettingsDoc } from "../src/server/repositories/site-settings";
import { ensureDatabaseIndexes } from "../src/lib/db/indexes";
import { assertNamedEnvironment } from "../src/lib/security/database-target";
import { DEMO_ROOMS, DEMO_SITE_SETTINGS } from "./seed-demo-data/catalog";

const SEED_MARKER = "bootstrap";

async function main() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.local";
  const parsed = parse(readFileSync(file, "utf8"));
  const environment = parsed.PEACOCK_ENV === "production" ? "production" : "development";
  if (environment === "production" && process.env.PEACOCK_ALLOW_PRODUCTION !== "1") {
    throw new Error("Refusing production bootstrap without PEACOCK_ALLOW_PRODUCTION=1.");
  }
  assertNamedEnvironment(environment, parsed.MONGODB_URI ?? "", parsed.MONGODB_DB ?? "");
  const uri = parsed.MONGODB_URI;
  const dbName = parsed.MONGODB_DB;
  if (!uri || !dbName) throw new Error("MONGODB_URI and MONGODB_DB required.");

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  await ensureDatabaseIndexes(db);
  const now = new Date();

  await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).updateOne(
    { _id: "main" },
    {
      $set: {
        ...DEMO_SITE_SETTINGS,
        lastUpdatedAt: now,
        seedSource: SEED_MARKER,
      },
    },
    { upsert: true },
  );

  const roomCount = await db.collection(COLLECTIONS.rooms).countDocuments({ status: "PUBLISHED" });
  if (roomCount === 0) {
    for (const room of DEMO_ROOMS) {
      await db.collection(COLLECTIONS.rooms).updateOne(
        { slug: room.slug },
        {
          $set: {
            slug: room.slug,
            name: room.name,
            description: room.description,
            capacity: room.capacity,
            amenities: [...room.amenities],
            images: [],
            priceDisplay: room.priceDisplay,
            currency: room.currency,
            status: "PUBLISHED",
            sortOrder: room.sortOrder,
            version: 1,
            seedSource: SEED_MARKER,
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );
    }
    console.log(`Inserted ${DEMO_ROOMS.length} published demo rooms.`);
  } else {
    console.log(`Rooms already present (${roomCount} published); skipped room seed.`);
  }

  await client.close();
  console.log("Site bootstrap complete: settings (WhatsApp, address, intros) updated.");
  console.log(`  WhatsApp: ${DEMO_SITE_SETTINGS.whatsappE164}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});