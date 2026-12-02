import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import {
  buildWebsiteMediaSlotMappings,
  inferCloudinaryCategory,
  type WebsiteMediaSlotMapping,
} from "../../src/lib/media/existing-website-media-registry";
import {
  proposedWebsiteImportPublicId,
  resolveWebsiteImportTarget,
  type WebsiteImportTarget,
} from "../../src/lib/media/website-import-ids";

const MEDIA_EXTENSIONS = new Set([".webp", ".jpg", ".jpeg", ".png", ".gif", ".avif", ".svg", ".mp4", ".webm", ".mov"]);
const PATH_IN_SOURCE =
  /["'`](\/(?:foods|girl|new-img|p-images|images|rooms|hero-placeholder\.svg)[^"'`]+)["'`]/g;

export type LocalMediaFileRecord = {
  originalFileName: string;
  originalSourcePath: string;
  publicPath: string;
  relativeRepoPath: string;
  mediaType: "image" | "video" | "vector";
  format: string;
  width: number | null;
  height: number | null;
  bytes: number;
  checksumSha256: string;
  storageLocation: "LOCAL_REPOSITORY";
  fileExists: boolean;
  proposedPublicId: string;
  cloudinaryCategory: "rooms" | "events" | "restaurant" | "general";
  importStatus: "pending" | "skipped_missing";
};

export type MediaInventory = {
  generatedAt: string;
  repoRoot: string;
  slotMappings: WebsiteMediaSlotMapping[];
  localFiles: LocalMediaFileRecord[];
  pathReferencesInSource: string[];
  unresolvedPaths: string[];
  duplicateChecksums: Array<{ checksumSha256: string; paths: string[] }>;
};

function sha256File(absPath: string): string {
  const hash = createHash("sha256");
  const data = readFileSync(absPath);
  hash.update(data);
  return hash.digest("hex");
}

function readImageSize(absPath: string): { width: number | null; height: number | null } {
  try {
    const buf = readFileSync(absPath);
    if (buf.length < 24) return { width: null, height: null };
    // PNG
    if (buf[0] === 0x89 && buf[1] === 0x50) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // JPEG
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset < buf.length) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        const len = buf.readUInt16BE(offset + 2);
        if (marker === 0xc0 || marker === 0xc2) {
          return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
        }
        offset += 2 + len;
      }
    }
    // WebP (VP8X chunk)
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      let offset = 12;
      while (offset + 8 <= buf.length) {
        const chunk = buf.toString("ascii", offset, offset + 4);
        const size = buf.readUInt32LE(offset + 4);
        if (chunk === "VP8X" && offset + 10 + size <= buf.length) {
          const w = 1 + (buf[offset + 10] | (buf[offset + 11] << 8) | (buf[offset + 12] << 16));
          const h = 1 + (buf[offset + 13] | (buf[offset + 14] << 8) | (buf[offset + 15] << 16));
          return { width: w, height: h };
        }
        offset += 8 + size + (size % 2);
      }
    }
  } catch {
    return { width: null, height: null };
  }
  return { width: null, height: null };
}

function mediaTypeFromExt(ext: string): LocalMediaFileRecord["mediaType"] {
  const lower = ext.toLowerCase();
  if (lower === ".svg") return "vector";
  if ([".mp4", ".webm", ".mov"].includes(lower)) return "video";
  return "image";
}

function walkPublicMedia(
  dir: string,
  repoRoot: string,
  importTarget: WebsiteImportTarget,
  acc: LocalMediaFileRecord[],
) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkPublicMedia(abs, repoRoot, importTarget, acc);
      continue;
    }
    const ext = extname(entry.name).toLowerCase();
    if (!MEDIA_EXTENSIONS.has(ext)) continue;
    const rel = relative(repoRoot, abs).replace(/\\/g, "/");
    const publicPath = `/${relative(join(repoRoot, "public"), abs).replace(/\\/g, "/")}`;
    const { width, height } = ext === ".svg" ? { width: null, height: null } : readImageSize(abs);
    const bytes = statSync(abs).size;
    const checksumSha256 = sha256File(abs);
    acc.push({
      originalFileName: entry.name,
      originalSourcePath: publicPath,
      publicPath,
      relativeRepoPath: rel,
      mediaType: mediaTypeFromExt(ext),
      format: ext.replace(/^\./, ""),
      width,
      height,
      bytes,
      checksumSha256,
      storageLocation: "LOCAL_REPOSITORY",
      fileExists: true,
      proposedPublicId: proposedWebsiteImportPublicId(publicPath, importTarget),
      cloudinaryCategory: inferCloudinaryCategory(publicPath),
      importStatus: "pending",
    });
  }
}

export function scanSourcePathReferences(repoRoot: string): string[] {
  const srcRoot = join(repoRoot, "src");
  const paths = new Set<string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(abs);
        continue;
      }
      if (!/\.(tsx?|css|md)$/.test(entry.name)) continue;
      const text = readFileSync(abs, "utf8");
      let match: RegExpExecArray | null;
      PATH_IN_SOURCE.lastIndex = 0;
      while ((match = PATH_IN_SOURCE.exec(text)) !== null) {
        const raw = decodeURI(match[1]);
        if (raw.includes("${")) continue;
        if (!/\.(webp|jpe?g|png|gif|avif|svg)$/i.test(raw)) continue;
        paths.add(raw);
      }
    }
  };
  walk(srcRoot);
  return [...paths].sort();
}

export function buildMediaInventory(
  repoRoot: string,
  importTarget: WebsiteImportTarget = resolveWebsiteImportTarget(process.env.PEACOCK_MEDIA_IMPORT_TARGET),
): MediaInventory {
  const slotMappings = buildWebsiteMediaSlotMappings().map((slot) => ({
    ...slot,
    proposedPublicId: proposedWebsiteImportPublicId(slot.publicPath, importTarget),
  }));
  const localFiles: LocalMediaFileRecord[] = [];
  const publicDir = join(repoRoot, "public");
  if (existsSync(publicDir)) walkPublicMedia(publicDir, repoRoot, importTarget, localFiles);
  localFiles.sort((a, b) => a.publicPath.localeCompare(b.publicPath));

  const byChecksum = new Map<string, string[]>();
  for (const file of localFiles) {
    const list = byChecksum.get(file.checksumSha256) ?? [];
    list.push(file.publicPath);
    byChecksum.set(file.checksumSha256, list);
  }
  const duplicateChecksums = [...byChecksum.entries()]
    .filter(([, paths]) => paths.length > 1)
    .map(([checksumSha256, paths]) => ({ checksumSha256, paths: paths.sort() }));

  const pathReferencesInSource = scanSourcePathReferences(repoRoot);
  const knownPaths = new Set(localFiles.map((f) => f.publicPath));
  const mappingPaths = new Set(slotMappings.map((m) => m.publicPath));
  const unresolvedPaths = [...mappingPaths]
    .filter((p) => !knownPaths.has(p))
    .sort();

  for (const path of unresolvedPaths) {
    if (mappingPaths.has(path)) {
      localFiles.push({
        originalFileName: path.split("/").pop() ?? path,
        originalSourcePath: path,
        publicPath: path,
        relativeRepoPath: `public${path}`,
        mediaType: "image",
        format: path.split(".").pop() ?? "",
        width: null,
        height: null,
        bytes: 0,
        checksumSha256: "",
        storageLocation: "LOCAL_REPOSITORY",
        fileExists: false,
        proposedPublicId: proposedWebsiteImportPublicId(path, importTarget),
        cloudinaryCategory: inferCloudinaryCategory(path),
        importStatus: "skipped_missing",
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    repoRoot,
    slotMappings,
    localFiles,
    pathReferencesInSource,
    unresolvedPaths,
    duplicateChecksums,
  };
}

/** Skip JPG masters when a WebP twin would share the same Cloudinary public ID (live site uses WebP). */
export function isArchivalJpegTwin(file: LocalMediaFileRecord, allFiles: LocalMediaFileRecord[]): boolean {
  if (!/^(jpe?g)$/i.test(file.format)) return false;
  const dir = file.publicPath.slice(0, file.publicPath.lastIndexOf("/"));
  return allFiles.some(
    (other) =>
      other.publicPath !== file.publicPath &&
      other.fileExists &&
      other.publicPath.startsWith(`${dir}/`) &&
      /\.webp$/i.test(other.originalFileName) &&
      other.proposedPublicId === file.proposedPublicId,
  );
}

export async function sha256FileStream(absPath: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(absPath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolvePromise(hash.digest("hex")));
    stream.on("error", reject);
  });
}