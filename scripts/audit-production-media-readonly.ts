/**
 * Read-only production media audit — no uploads, no writes.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import { DATABASE_NAMES } from "../src/lib/security/database-target";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");

function loadEnv() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.production.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  const uri = parsed.MONGODB_URI ?? "";
  const dbName = parsed.MONGODB_DB ?? "";
  if (process.env.PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION !== "1") {
    throw new Error("Set PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1 for read-only production audit.");
  }
  if (dbName !== DATABASE_NAMES.production) {
    throw new Error(`Production audit must target ${DATABASE_NAMES.production}, got ${dbName}`);
  }
  return { uri, dbName, file };
}

async function main() {
  const { uri, dbName, file } = loadEnv();
  if (!uri) throw new Error(`MONGODB_URI required in ${file}`);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const [rooms, events, menu, settings, media] = await Promise.all([
      db.collection(COLLECTIONS.rooms).find({ status: "PUBLISHED" }).project({ slug: 1, images: 1 }).toArray(),
      db.collection(COLLECTIONS.events).find({ status: "PUBLISHED" }).project({ slug: 1, heroMedia: 1 }).toArray(),
      db.collection(COLLECTIONS.menuItems).find({ published: true }).project({ name: 1, image: 1, sortOrder: 1 }).toArray(),
      db.collection(COLLECTIONS.siteSettings).findOne({ _id: "main" as never }),
      db
        .collection(COLLECTIONS.mediaAssets)
        .find({ isExistingWebsiteAsset: true })
        .project({ publicId: 1, originalSourcePath: 1, isProtected: 1 })
        .limit(500)
        .toArray(),
    ]);
    const out = resolve(repoRoot, "data/production-media-readonly-audit.json");
    writeFileSync(
      out,
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          database: dbName,
          mode: "read_only",
          counts: {
            publishedRooms: rooms.length,
            publishedEvents: events.length,
            publishedMenuItems: menu.length,
            protectedMedia: media.length,
          },
          rooms,
          events,
          menuItems: menu,
          siteSettings: settings,
          protectedMediaSample: media.slice(0, 20),
        },
        null,
        2,
      )}\n`,
    );
    console.log(`Wrote ${out} (read-only)`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});