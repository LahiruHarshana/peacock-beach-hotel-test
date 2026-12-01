/**
 * Read-only audit of database-managed media vs public fallbacks.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import { resolveMenuImage } from "../src/lib/dining/resolve-menu-image";
import { HOME_PHOTOS } from "../src/lib/content/home-photos";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");
const outPath = resolve(repoRoot, "data/dynamic-website-media-audit.json");

function loadEnv() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  return { file, uri: parsed.MONGODB_URI ?? "", dbName: parsed.MONGODB_DB ?? "" };
}

async function main() {
  const { uri, dbName, file } = loadEnv();
  if (!uri || !dbName) throw new Error(`MONGODB_URI and MONGODB_DB required (${file}).`);
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const rooms = await db
      .collection(COLLECTIONS.rooms)
      .find({})
      .project({ slug: 1, status: 1, images: 1, seedSource: 1 })
      .toArray();
    const events = await db
      .collection(COLLECTIONS.events)
      .find({})
      .project({ slug: 1, status: 1, heroMedia: 1, seedSource: 1 })
      .toArray();
    const menuItems = await db
      .collection(COLLECTIONS.menuItems)
      .find({})
      .project({ name: 1, image: 1, sortOrder: 1, published: 1, seedSource: 1 })
      .toArray();
    const settings = await db.collection(COLLECTIONS.siteSettings).findOne({ _id: "main" as never });
    const mediaAssets = await db
      .collection(COLLECTIONS.mediaAssets)
      .find({ isExistingWebsiteAsset: true })
      .project({ publicId: 1, originalSourcePath: 1, secureUrl: 1 })
      .limit(500)
      .toArray();

    const roomRows = rooms.map((room) => {
      const images = Array.isArray(room.images) ? room.images : [];
      const effective =
        images.length > 0
          ? images.map((img: { publicId?: string; order?: number }) => ({
              type: "cloudinary" as const,
              publicId: String(img.publicId ?? ""),
              order: img.order ?? 0,
            }))
          : [
              {
                type: "local_fallback" as const,
                paths: [HOME_PHOTOS.seaRoom, HOME_PHOTOS.balcony, HOME_PHOTOS.bedroom],
              },
            ];
      return {
        slug: String(room.slug),
        status: room.status,
        seedSource: room.seedSource ?? null,
        gallery: images,
        effectivePublicMedia: effective,
      };
    });

    const menuRows = menuItems.map((item) => {
      const sortOrder = typeof item.sortOrder === "number" ? item.sortOrder : 0;
      const stored = typeof item.image === "string" ? item.image : null;
      return {
        id: String(item._id),
        nameEn: item.name?.en ?? "",
        published: item.published,
        seedSource: item.seedSource ?? null,
        storedImage: stored,
        effectivePublicPath: resolveMenuImage(stored, sortOrder),
      };
    });

    const report = {
      generatedAt: new Date().toISOString(),
      database: dbName,
      envFile: file,
      summary: {
        rooms: rooms.length,
        publishedRooms: rooms.filter((r) => r.status === "PUBLISHED").length,
        events: events.length,
        menuItems: menuItems.length,
        protectedMediaAssets: mediaAssets.length,
      },
      rooms: roomRows,
      events: events.map((event) => ({
        slug: String(event.slug),
        status: event.status,
        seedSource: event.seedSource ?? null,
        heroMedia: event.heroMedia ?? null,
        effectivePublicMedia: event.heroMedia?.publicId
          ? { type: "cloudinary", publicId: event.heroMedia.publicId }
          : { type: "static_site_photography", note: "Uses hardcoded site modules when hero unset" },
      })),
      menuItems: menuRows,
      siteSettings: settings
        ? {
            version: settings.version,
            heroImagePublicId: settings.heroImagePublicId ?? null,
            storyImagePublicId: settings.storyImagePublicId ?? null,
            restaurantImagePublicId: settings.restaurantImagePublicId ?? null,
            note: "When null, public pages use src/lib/content/* paths",
          }
        : null,
      protectedMediaAssets: mediaAssets,
    };
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`Wrote ${outPath}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});