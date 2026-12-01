/**
 * Idempotent import of original public-site media into Cloudinary + MongoDB.
 * Dry-run by default. Apply requires explicit authorization flags.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";
import { v2 as cloudinary } from "cloudinary";
import { COLLECTIONS } from "../src/lib/db/collections";
import { isAllowedImage } from "../src/lib/media/policy";
import { assertNamedEnvironment, DATABASE_NAMES } from "../src/lib/security/database-target";
import {
  buildMediaInventory,
  type LocalMediaFileRecord,
  type MediaInventory,
} from "./lib/existing-website-media-core";
import { websiteImportNamespace, type MediaImportTarget } from "../src/lib/media/website-import-ids";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");
const outManifest = resolve(repoRoot, "data/existing-website-media-manifest.json");
const outReport = resolve(repoRoot, "data/existing-website-media-import-execution.json");

type ExecutionReport = {
  mode: "dry-run" | "apply";
  generatedAt: string;
  environment: string;
  database: string;
  inventorySummary: {
    localFiles: number;
    images: number;
    videos: number;
    slotMappings: number;
    unresolvedPaths: number;
    duplicateChecksumGroups: number;
  };
  cloudinary: {
    reused: number;
    uploaded: number;
    skippedSvg: number;
    errors: Array<{ publicId: string; message: string }>;
  };
  mongodb: {
    mediaRegistered: number;
    mediaSkippedExisting: number;
    slotMappingsWritten: number;
    slotMappingsSkipped: number;
    errors: Array<{ key: string; message: string }>;
  };
  mappingConflicts: Array<{ publicPath: string; publicIds: string[] }>;
  importTarget: MediaImportTarget;
  cloudinaryNamespace: string;
  probe?: {
    plannedUploads: number;
    plannedReuse: number;
    plannedSkipSvg: number;
    mongoRecordsExisting: number;
    mongoRecordsMissing: number;
    identityConflicts: Array<{ publicId: string; message: string }>;
  };
};

function resolveImportTarget(): MediaImportTarget {
  const raw = process.env.PEACOCK_MEDIA_IMPORT_TARGET ?? process.env.PEACOCK_ENV ?? "development";
  if (raw === "staging" || raw === "production") return raw;
  return "development";
}

function loadEnv() {
  const apply = process.argv.includes("--apply");
  const envFile =
    process.env.PEACOCK_ENV_FILE ??
    (apply || process.env.PEACOCK_MEDIA_IMPORT_PROBE_CLOUDINARY === "1"
      ? ".env.staging.local"
      : ".env.local");
  const parsed = parse(readFileSync(resolve(repoRoot, envFile), "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
  process.env.PEACOCK_ENV ??= parsed.PEACOCK_ENV ?? "development";
  return { apply, envFile, parsed };
}

function assertApplyAuthorized(apply: boolean, parsed: Record<string, string>) {
  if (!apply) return;
  if (process.env.PEACOCK_MEDIA_IMPORT_APPLY !== "1") {
    throw new Error("Apply mode requires PEACOCK_MEDIA_IMPORT_APPLY=1 in the environment.");
  }
  const uri = parsed.MONGODB_URI ?? "";
  const dbName = parsed.MONGODB_DB ?? "";
  if (!uri || !dbName) throw new Error("MONGODB_URI and MONGODB_DB are required for apply mode.");
  const target = process.env.PEACOCK_MEDIA_IMPORT_TARGET ?? "development";
  if (target === "production" && process.env.PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION !== "1") {
    throw new Error("Production import requires PEACOCK_MEDIA_IMPORT_ALLOW_PRODUCTION=1.");
  }
  if (target === "staging") {
    assertNamedEnvironment("staging", uri, dbName);
  } else if (target === "production") {
    if (dbName !== DATABASE_NAMES.production) {
      throw new Error(`Production import must use database ${DATABASE_NAMES.production}.`);
    }
  }
}

function configureCloudinary(parsed: Record<string, string>) {
  const cloudName = parsed.CLOUDINARY_CLOUD_NAME;
  const apiKey = parsed.CLOUDINARY_API_KEY;
  const apiSecret = parsed.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary credentials missing — import can inventory only.");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

function inventorySummary(inventory: MediaInventory): ExecutionReport["inventorySummary"] {
  const images = inventory.localFiles.filter((f) => f.mediaType === "image" && f.fileExists).length;
  const videos = inventory.localFiles.filter((f) => f.mediaType === "video" && f.fileExists).length;
  return {
    localFiles: inventory.localFiles.filter((f) => f.fileExists).length,
    images,
    videos,
    slotMappings: inventory.slotMappings.length,
    unresolvedPaths: inventory.unresolvedPaths.length,
    duplicateChecksumGroups: inventory.duplicateChecksums.length,
  };
}

function detectMappingConflicts(inventory: MediaInventory) {
  const byPath = new Map<string, Set<string>>();
  for (const slot of inventory.slotMappings) {
    const ids = byPath.get(slot.publicPath) ?? new Set<string>();
    ids.add(slot.proposedPublicId);
    byPath.set(slot.publicPath, ids);
  }
  for (const file of inventory.localFiles) {
    const ids = byPath.get(file.publicPath) ?? new Set<string>();
    ids.add(file.proposedPublicId);
    byPath.set(file.publicPath, ids);
  }
  return [...byPath.entries()]
    .filter(([, ids]) => ids.size > 1)
    .map(([publicPath, ids]) => ({ publicPath, publicIds: [...ids].sort() }));
}

async function planCloudinary(file: LocalMediaFileRecord) {
  if (!file.fileExists) return { action: "missing" as const };
  if (file.mediaType === "vector") return { action: "skip_svg" as const };
  if (file.mediaType === "video") return { action: "video_manual" as const };
  try {
    const existing = await cloudinary.api.resource(file.proposedPublicId, { resource_type: "image" });
    return { action: "reuse" as const, secureUrl: String(existing.secure_url) };
  } catch {
    return { action: "upload" as const };
  }
}

async function uploadOriginal(file: LocalMediaFileRecord) {
  const abs = resolve(repoRoot, file.relativeRepoPath);
  const result = await cloudinary.uploader.upload(abs, {
    public_id: file.proposedPublicId,
    overwrite: false,
    resource_type: "image",
  });
  if (!isAllowedImage(result.format, result.bytes)) {
    throw new Error(`Uploaded asset failed policy check: ${file.proposedPublicId}`);
  }
  return result;
}

async function registerMediaAsset(
  db: Awaited<ReturnType<MongoClient["db"]>>,
  file: LocalMediaFileRecord,
  secureUrl: string,
  width: number | null,
  height: number | null,
  bytes: number,
  format: string,
) {
  const existing = await db.collection(COLLECTIONS.mediaAssets).findOne({
    $or: [{ publicId: file.proposedPublicId }, { originalSourcePath: file.publicPath }],
  });
  if (existing?.checksum && file.checksumSha256 && existing.checksum !== file.checksumSha256) {
    throw new Error(`Checksum conflict for ${file.proposedPublicId}`);
  }
  if (existing && existing.publicId !== file.proposedPublicId) {
    throw new Error(`originalSourcePath already mapped to ${existing.publicId}`);
  }
  const now = new Date();
  await db.collection(COLLECTIONS.mediaAssets).updateOne(
    { publicId: file.proposedPublicId, resourceType: "image" },
    {
      $setOnInsert: {
        publicId: file.proposedPublicId,
        resourceType: "image" as const,
        createdAt: now,
        isExistingWebsiteAsset: true,
        isProtected: true,
      },
      $set: {
        secureUrl,
        bytes,
        format,
        width,
        height,
        usage: file.cloudinaryCategory,
        originalFileName: file.originalFileName,
        originalSourcePath: file.publicPath,
        sourceType: "LOCAL_EXISTING",
        checksum: file.checksumSha256,
        updatedAt: now,
      },
    },
    { upsert: true },
  );
  return existing ? "skipped" : "registered";
}

async function registerSlotMappings(db: Awaited<ReturnType<MongoClient["db"]>>, inventory: MediaInventory) {
  let written = 0;
  let skipped = 0;
  for (const slot of inventory.slotMappings) {
    const file = inventory.localFiles.find((f) => f.publicPath === slot.publicPath);
    const result = await db.collection(COLLECTIONS.websiteMediaSlotMappings).updateOne(
      { slotKey: slot.slotKey },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: {
          slotKey: slot.slotKey,
          publicPath: slot.publicPath,
          page: slot.page,
          section: slot.section,
          contentModule: slot.contentModule,
          slot: slot.slot,
          displayOrder: slot.displayOrder ?? null,
          locale: slot.locale,
          mediaAssetPublicId: file?.proposedPublicId ?? slot.proposedPublicId,
          source: "HARDCODED_CONTENT_MODULE",
          isExistingWebsiteAsset: true,
          updatedAt: new Date(),
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) written += 1;
    else skipped += 1;
  }
  return { written, skipped };
}

async function main() {
  const { apply, envFile, parsed } = loadEnv();
  assertApplyAuthorized(apply, parsed);
  const importTarget = resolveImportTarget();
  const inventory = buildMediaInventory(repoRoot, importTarget);
  mkdirSync(dirname(outManifest), { recursive: true });
  writeFileSync(outManifest, `${JSON.stringify(inventory, null, 2)}\n`);

  const probe = {
    plannedUploads: 0,
    plannedReuse: 0,
    plannedSkipSvg: 0,
    mongoRecordsExisting: 0,
    mongoRecordsMissing: 0,
    identityConflicts: [] as Array<{ publicId: string; message: string }>,
  };

  const report: ExecutionReport = {
    mode: apply ? "apply" : "dry-run",
    generatedAt: new Date().toISOString(),
    environment: process.env.PEACOCK_ENV ?? importTarget,
    database: parsed.MONGODB_DB ?? "(not loaded)",
    inventorySummary: inventorySummary(inventory),
    cloudinary: { reused: 0, uploaded: 0, skippedSvg: 0, errors: [] },
    mongodb: { mediaRegistered: 0, mediaSkippedExisting: 0, slotMappingsWritten: 0, slotMappingsSkipped: 0, errors: [] },
    mappingConflicts: detectMappingConflicts(inventory),
    importTarget,
    cloudinaryNamespace: websiteImportNamespace(importTarget),
    probe,
  };

  const importable = inventory.localFiles.filter((f) => {
    if (!f.fileExists || f.mediaType !== "image") return false;
    if (/\.jpe?g$/i.test(f.publicPath)) {
      const webpTwin = f.publicPath.replace(/\.jpe?g$/i, ".webp");
      if (inventory.localFiles.some((other) => other.publicPath === webpTwin)) return false;
    }
    return true;
  });
  const probeMode = process.env.PEACOCK_MEDIA_IMPORT_PROBE_CLOUDINARY === "1";
  let cloudinaryReady = false;
  if (apply || probeMode) {
    try {
      configureCloudinary(parsed);
      cloudinaryReady = true;
    } catch (error) {
      console.warn(error instanceof Error ? error.message : error);
    }
  }

  let mongoDb: Awaited<ReturnType<MongoClient["db"]>> | null = null;
  let mongoClient: MongoClient | null = null;
  if ((apply || probeMode) && parsed.MONGODB_URI && parsed.MONGODB_DB) {
    mongoClient = new MongoClient(parsed.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
    await mongoClient.connect();
    mongoDb = mongoClient.db(parsed.MONGODB_DB);
  }

  try {
    for (const file of importable) {
      if (mongoDb) {
        const doc = await mongoDb.collection(COLLECTIONS.mediaAssets).findOne({
          $or: [{ publicId: file.proposedPublicId }, { originalSourcePath: file.publicPath }],
        });
        if (doc) {
          probe.mongoRecordsExisting += 1;
          if (doc.checksum && file.checksumSha256 && doc.checksum !== file.checksumSha256) {
            probe.identityConflicts.push({
              publicId: file.proposedPublicId,
              message: `Mongo checksum mismatch for ${file.publicPath}`,
            });
          }
        } else {
          probe.mongoRecordsMissing += 1;
        }
      }

      if (!cloudinaryReady) continue;

      try {
        const plan = await planCloudinary(file);
        if (plan.action === "skip_svg") {
          report.cloudinary.skippedSvg += 1;
          probe.plannedSkipSvg += 1;
          continue;
        }
        if (plan.action === "reuse") {
          report.cloudinary.reused += 1;
          probe.plannedReuse += 1;
          if (apply && mongoDb) {
            const status = await registerMediaAsset(
              mongoDb,
              file,
              plan.secureUrl,
              file.width,
              file.height,
              file.bytes,
              file.format,
            );
            if (status === "registered") report.mongodb.mediaRegistered += 1;
            else report.mongodb.mediaSkippedExisting += 1;
          }
          continue;
        }
        if (plan.action === "upload") {
          probe.plannedUploads += 1;
          if (!apply) continue;
          const uploaded = await uploadOriginal(file);
          report.cloudinary.uploaded += 1;
          if (mongoDb) {
            const status = await registerMediaAsset(
              mongoDb,
              file,
              String(uploaded.secure_url),
              uploaded.width ?? file.width,
              uploaded.height ?? file.height,
              uploaded.bytes ?? file.bytes,
              String(uploaded.format),
            );
            if (status === "registered") report.mongodb.mediaRegistered += 1;
            else report.mongodb.mediaSkippedExisting += 1;
          }
        }
      } catch (error) {
        report.cloudinary.errors.push({
          publicId: file.proposedPublicId,
          message:
          error instanceof Error
            ? error.message
            : typeof error === "object" && error && "message" in error
              ? String((error as { message?: string }).message)
              : String(error),
        });
      }
    }

    if (apply && mongoDb) {
      const slotResult = await registerSlotMappings(mongoDb, inventory);
      report.mongodb.slotMappingsWritten = slotResult.written;
      report.mongodb.slotMappingsSkipped = slotResult.skipped;
    } else {
      console.log(
        `[${report.mode}] target=${importTarget} namespace=${report.cloudinaryNamespace} files=${importable.length} slots=${inventory.slotMappings.length} env=${envFile}`,
      );
      if (probeMode) {
        console.log(
          `[probe] uploads=${probe.plannedUploads} reuse=${probe.plannedReuse} mongo_missing=${probe.mongoRecordsMissing} mongo_existing=${probe.mongoRecordsExisting}`,
        );
      }
    }
  } finally {
    await mongoClient?.close().catch(() => undefined);
  }

  writeFileSync(outReport, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Wrote ${relativePath(outManifest)} and ${relativePath(outReport)} (${report.mode}).`);
}

function relativePath(abs: string) {
  return abs.startsWith(repoRoot) ? abs.slice(repoRoot.length + 1) : abs;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});