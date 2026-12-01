import {
  EXISTING_ROOM_STILL_PUBLIC_IDS,
  inferCloudinaryCategory,
} from "@/lib/media/existing-website-media-registry";

export type MediaImportTarget = "development" | "staging" | "production";

const SLUG = /[^a-z0-9]+/gi;

function normalizePath(publicPath: string): string {
  const decoded = decodeURI(publicPath.trim());
  return decoded.startsWith("/") ? decoded : `/${decoded}`;
}

function slugFromPath(publicPath: string): string {
  const base = publicPath.split("/").pop() ?? "asset";
  return base
    .replace(/\.(webp|jpe?g|png|avif)$/i, "")
    .replace(SLUG, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 72);
}

/** Cloudinary folder root for original-website imports (additive; does not rename live assets). */
export function websiteImportNamespace(target: MediaImportTarget): string {
  if (target === "staging") return "peacock-test/website";
  if (target === "production") return "peacock/prod/website";
  return "peacock/dev/website";
}

/**
 * On development, room stills may already exist under peacock/dev/rooms/* — preserve those IDs.
 * Staging/production imports use the website namespace.
 */
export function proposedWebsiteImportPublicId(publicPath: string, target: MediaImportTarget): string {
  const normalized = normalizePath(publicPath);
  if (target === "development") {
    const legacyRoom = EXISTING_ROOM_STILL_PUBLIC_IDS[normalized];
    if (legacyRoom) return legacyRoom;
  }
  const category = inferCloudinaryCategory(normalized);
  const slug = slugFromPath(normalized);
  return `${websiteImportNamespace(target)}/${category}/${slug}`;
}

export function isWebsiteImportPublicId(publicId: string): boolean {
  return (
    /^peacock\/dev\/website\//.test(publicId) ||
    /^peacock-test\/website\//.test(publicId) ||
    /^peacock\/prod\/website\//.test(publicId) ||
    Object.values(EXISTING_ROOM_STILL_PUBLIC_IDS).includes(publicId)
  );
}