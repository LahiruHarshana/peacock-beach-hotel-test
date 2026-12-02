/**
 * Read-only reconciliation: manifest + MongoDB + slot mappings.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { MongoClient } from "mongodb";
import { COLLECTIONS } from "../src/lib/db/collections";
import { buildMediaInventory, isArchivalJpegTwin } from "./lib/existing-website-media-core";
import { resolveWebsiteImportTarget } from "../src/lib/media/website-import-ids";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");
const outPath = resolve(repoRoot, "data/media-reconciliation-table.json");

function loadEnv() {
  const file = process.env.PEACOCK_ENV_FILE ?? ".env.staging.local";
  const parsed = parse(readFileSync(resolve(repoRoot, file), "utf8"));
  return { file, uri: parsed.MONGODB_URI ?? "", dbName: parsed.MONGODB_DB ?? "" };
}

async function main() {
  const target = resolveWebsiteImportTarget(process.env.PEACOCK_MEDIA_IMPORT_TARGET);
  const inventory = buildMediaInventory(repoRoot, target);
  const importable = inventory.localFiles.filter(
    (f) => f.fileExists && f.mediaType === "image" && !isArchivalJpegTwin(f, inventory.localFiles),
  );
  const { uri, dbName, file } = loadEnv();
  if (!uri || !dbName) throw new Error(`Mongo config required (${file})`);

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
  await client.connect();
  try {
    const db = client.db(dbName);
    const assets = await db
      .collection(COLLECTIONS.mediaAssets)
      .find({ isExistingWebsiteAsset: true })
      .project({
        publicId: 1,
        originalSourcePath: 1,
        checksum: 1,
        isProtected: 1,
        secureUrl: 1,
      })
      .toArray();
    const slots = await db.collection(COLLECTIONS.websiteMediaSlotMappings).find({}).toArray();
    const byPath = new Map(assets.map((a) => [String(a.originalSourcePath), a]));
    const byPublicId = new Map(assets.map((a) => [String(a.publicId), a]));

    const rows = importable.map((file) => {
      const mongo =
        byPath.get(file.publicPath) ??
        byPublicId.get(file.proposedPublicId) ??
        null;
      const slotRefs = slots.filter(
        (s) => s.publicPath === file.publicPath || s.mediaAssetPublicId === file.proposedPublicId,
      );
      return {
        originalPath: file.publicPath,
        checksumSha256: file.checksumSha256,
        cloudinaryPublicId: file.proposedPublicId,
        mongoId: mongo?._id ? String(mongo._id) : null,
        mongoPublicId: mongo?.publicId ? String(mongo.publicId) : null,
        isProtected: Boolean(mongo?.isProtected),
        slotKeys: slotRefs.map((s) => String(s.slotKey)),
        registrationStatus: mongo ? "registered" : "missing_mongo",
        verificationStatus: mongo?.checksum === file.checksumSha256 ? "checksum_match" : mongo ? "checksum_mismatch" : "not_registered",
        notes: isArchivalJpegTwin(file, inventory.localFiles) ? "archival_jpeg_twin" : undefined,
      };
    });

    const archival = inventory.localFiles.filter((f) => isArchivalJpegTwin(f, inventory.localFiles));
    const summary = {
      generatedAt: new Date().toISOString(),
      database: dbName,
      importTarget: target,
      importableImages: importable.length,
      protectedMongoRecords: assets.length,
      uniqueCloudinaryPublicIds: new Set(importable.map((f) => f.proposedPublicId)).size,
      slotMappings: slots.length,
      archivalJpegSkipped: archival.length,
      missingMongo: rows.filter((r) => r.registrationStatus === "missing_mongo").length,
      explainCountGap:
        "Cloudinary reuse count can exceed unique Mongo rows when one asset serves multiple slots; archival JPEGs are excluded from import.",
    };

    writeFileSync(outPath, `${JSON.stringify({ summary, rows, archivalPaths: archival.map((a) => a.publicPath) }, null, 2)}\n`);
    console.log(`Wrote ${outPath}`);
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});