import {
  EXISTING_ROOM_STILL_PUBLIC_IDS,
  inferCloudinaryCategory,
} from "@/lib/media/existing-website-media-registry";
import { DEVELOPMENT_MEDIA_NAMESPACE, PRODUCTION_MEDIA_NAMESPACE, TEST_MEDIA_NAMESPACE } from "@/lib/media/policy";
import type { MediaEnvironment } from "@/lib/media/policy";

const ASSET_SLUG = /[^a-z0-9]+/gi;

function normalizePublicPath(path: string): string {
  const decoded = decodeURI(path.trim());
  return decoded.startsWith("/") ? decoded : `/${decoded}`;
}

function slugFromPublicPath(publicPath: string): string {
  const base = publicPath.split("/").pop() ?? "asset";
  const stem = base.replace(/\.(webp|jpe?g|png|avif|gif)$/i, "");
  return stem
    .replace(ASSET_SLUG, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 72);
}

export type WebsiteImportTarget = MediaEnvironment | "development";

export function websiteImportNamespace(target: WebsiteImportTarget): string {
  if (target === "staging") return `${TEST_MEDIA_NAMESPACE}/website`;
  if (target === "production") return `${PRODUCTION_MEDIA_NAMESPACE}/website`;
  return `${DEVELOPMENT_MEDIA_NAMESPACE}`;
}

export function proposedWebsiteImportPublicId(
  publicPath: string,
  target: WebsiteImportTarget,
  options?: { archivalMaster?: boolean },
): string {
  const normalized = normalizePublicPath(publicPath);
  const archivalSuffix = options?.archivalMaster ? "-archival-master" : "";
  if (target === "development") {
    const legacyRoom = EXISTING_ROOM_STILL_PUBLIC_IDS[normalized];
    if (legacyRoom) return legacyRoom;
    const category = inferCloudinaryCategory(normalized);
    const slug = slugFromPublicPath(normalized);
    return `${DEVELOPMENT_MEDIA_NAMESPACE}/${category}/${slug}${archivalSuffix}`;
  }
  if (normalized.startsWith("/rooms/")) {
    const fileName = normalized.split("/").pop()?.replace(/\.(webp|jpe?g|png)$/i, "") ?? "room";
    return `${websiteImportNamespace(target)}/rooms/${fileName}${archivalSuffix}`;
  }
  const category = inferCloudinaryCategory(normalized);
  const slug = slugFromPublicPath(normalized);
  return `${websiteImportNamespace(target)}/${category}/${slug}${archivalSuffix}`;
}

export function resolveWebsiteImportTarget(value?: string): WebsiteImportTarget {
  if (value === "staging" || value === "production") return value;
  if (process.env.PEACOCK_ENV === "staging") return "staging";
  if (process.env.PEACOCK_ENV === "production") return "production";
  return "development";
}