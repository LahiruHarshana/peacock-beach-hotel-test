/**
 * Authoritative mapping of original public-site media (local paths + content slots).
 * Public pages keep reading `src/lib/content/*` and `/public/**` — this registry is for
 * CMS previews, import scripts, and delete-protection only.
 */
import { FOOD_PHOTOS } from "@/lib/content/food-photos";
import { GIRL_PHOTOS } from "@/lib/content/girl-photos";
import { HOME_PHOTOS } from "@/lib/content/home-photos";
import { ROOM_HIGHLIGHT_IMAGES } from "@/lib/content/room-highlight-photos";
import { SITE_IMAGES } from "@/lib/content/site-images";

export type WebsiteMediaSlotMapping = {
  slotKey: string;
  publicPath: string;
  page: string;
  section: string;
  contentModule: string;
  slot: string;
  displayOrder?: number;
  locale: "all" | "en" | "ru";
  proposedPublicId: string;
  cloudinaryCategory: "rooms" | "events" | "restaurant" | "general";
};

/** Stable Cloudinary IDs for room stills already paired with `public/rooms/*`. */
export const EXISTING_ROOM_STILL_PUBLIC_IDS: Record<string, string> = {
  "/rooms/room-coastal-balcony.webp": "peacock/dev/rooms/room-coastal-balcony",
  "/rooms/room-twin-balcony.webp": "peacock/dev/rooms/room-twin-balcony",
  "/rooms/room-vaulted-garden.webp": "peacock/dev/rooms/room-vaulted-garden",
  "/rooms/room-marble-sea-suite.webp": "peacock/dev/rooms/room-marble-sea-suite",
  "/rooms/room-family-four-poster.webp": "peacock/dev/rooms/room-family-four-poster",
  "/rooms/room-sunset-ocean-suite.webp": "peacock/dev/rooms/room-sunset-ocean-suite",
};

const ASSET_SLUG = /[^a-z0-9]+/gi;

function normalizePublicPath(path: string): string {
  const decoded = decodeURI(path.trim());
  return decoded.startsWith("/") ? decoded : `/${decoded}`;
}

function slugFromPublicPath(publicPath: string): string {
  const base = publicPath.split("/").pop() ?? "asset";
  const stem = base.replace(/\.(webp|jpe?g|png|avif)$/i, "");
  return stem
    .replace(ASSET_SLUG, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 72);
}

export function inferCloudinaryCategory(publicPath: string): WebsiteMediaSlotMapping["cloudinaryCategory"] {
  if (publicPath.startsWith("/rooms/")) return "rooms";
  if (publicPath.startsWith("/foods/")) return "restaurant";
  return "general";
}

/** Deterministic import ID for a local original (development namespace). */
export function proposedPublicIdForLocalPath(publicPath: string): string {
  const normalized = normalizePublicPath(publicPath);
  const roomId = EXISTING_ROOM_STILL_PUBLIC_IDS[normalized];
  if (roomId) return roomId;
  const category = inferCloudinaryCategory(normalized);
  const slug = slugFromPublicPath(normalized);
  const name = slug.replace(/--+/g, "-").slice(0, 80);
  return `peacock/dev/${category}/${name}`;
}

function mapRecord(
  record: Record<string, string>,
  input: {
    contentModule: string;
    page: string;
    sectionPrefix: string;
    locale?: WebsiteMediaSlotMapping["locale"];
  },
): WebsiteMediaSlotMapping[] {
  const locale = input.locale ?? "all";
  return Object.entries(record).map(([slot, publicPath]) => {
    const path = normalizePublicPath(publicPath);
    const slotKey = `${input.contentModule}.${slot}`;
    return {
      slotKey,
      publicPath: path,
      page: input.page,
      section: `${input.sectionPrefix}.${slot}`,
      contentModule: input.contentModule,
      slot,
      locale,
      proposedPublicId: proposedPublicIdForLocalPath(path),
      cloudinaryCategory: inferCloudinaryCategory(path),
    };
  });
}

export function buildWebsiteMediaSlotMappings(): WebsiteMediaSlotMapping[] {
  const home = mapRecord(HOME_PHOTOS, {
    contentModule: "home-photos",
    page: "multi",
    sectionPrefix: "home",
  });
  const site = mapRecord(SITE_IMAGES, {
    contentModule: "site-images",
    page: "multi",
    sectionPrefix: "site",
  });
  const girl = mapRecord(GIRL_PHOTOS, {
    contentModule: "girl-photos",
    page: "multi",
    sectionPrefix: "lifestyle",
  });
  const food = mapRecord(FOOD_PHOTOS, {
    contentModule: "food-photos",
    page: "restaurant",
    sectionPrefix: "dining",
  });
  const highlights: WebsiteMediaSlotMapping[] = ROOM_HIGHLIGHT_IMAGES.map((publicPath, index) => {
    const path = normalizePublicPath(publicPath);
    return {
      slotKey: `room-highlight-photos[${index}]`,
      publicPath: path,
      page: "home|rooms",
      section: `roomHighlights[${index}]`,
      contentModule: "room-highlight-photos",
      slot: String(index),
      displayOrder: index,
      locale: "all",
      proposedPublicId: proposedPublicIdForLocalPath(path),
      cloudinaryCategory: inferCloudinaryCategory(path),
    };
  });

  const heroPlaceholder: WebsiteMediaSlotMapping = {
    slotKey: "hero.placeholder",
    publicPath: "/hero-placeholder.svg",
    page: "home",
    section: "hero.fallbackCss",
    contentModule: "typography-mask-hero",
    slot: "placeholder",
    locale: "all",
    proposedPublicId: "peacock/dev/general/hero-placeholder-svg",
    cloudinaryCategory: "general",
  };

  const roomStills: WebsiteMediaSlotMapping[] = Object.entries(EXISTING_ROOM_STILL_PUBLIC_IDS).map(
    ([publicPath, proposedPublicId]) => ({
      slotKey: `public-rooms${publicPath}`,
      publicPath,
      page: "rooms",
      section: "roomCard.fallbackStill",
      contentModule: "public/rooms",
      slot: publicPath.split("/").pop() ?? "room",
      locale: "all",
      proposedPublicId,
      cloudinaryCategory: "rooms" as const,
    }),
  );

  return [...home, ...site, ...girl, ...food, ...highlights, heroPlaceholder, ...roomStills];
}

export function uniqueLocalPathsFromMappings(mappings: WebsiteMediaSlotMapping[]): string[] {
  return [...new Set(mappings.map((item) => normalizePublicPath(item.publicPath)))].sort();
}