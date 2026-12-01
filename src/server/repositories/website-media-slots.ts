import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import {
  buildWebsiteMediaSlotMappings,
  type WebsiteMediaSlotMapping,
} from "@/lib/media/existing-website-media-registry";

export type WebsiteMediaSlotView = WebsiteMediaSlotMapping & {
  /** Live public path used for admin previews (authoritative until CMS cutover). */
  previewPath: string;
  mediaAssetPublicId?: string;
};

import type { ContentStudioSectionId } from "@/lib/content/cms-types";

const MODULE_SECTIONS: Record<string, ContentStudioSectionId[]> = {
  "home-photos": ["homepage"],
  "room-highlight-photos": ["homepage", "rooms"],
  "site-images": ["homepage", "about", "restaurant", "events", "contact"],
  "girl-photos": ["homepage", "about", "rooms", "restaurant", "reviews", "contact"],
  "food-photos": ["restaurant"],
  "public/rooms": ["rooms"],
  "typography-mask-hero": ["homepage"],
};

function slotInSection(slot: WebsiteMediaSlotMapping, sectionId: ContentStudioSectionId) {
  const mapped = MODULE_SECTIONS[slot.contentModule];
  if (mapped) return mapped.includes(sectionId);
  return slot.page.includes(sectionId);
}

export async function listWebsiteMediaSlotsForAdmin(
  sectionId?: ContentStudioSectionId,
): Promise<WebsiteMediaSlotView[]> {
  const fallback = buildWebsiteMediaSlotMappings();
  const db = await getDb();
  const stored = await db
    .collection(COLLECTIONS.websiteMediaSlotMappings)
    .find({})
    .sort({ slotKey: 1 })
    .limit(500)
    .toArray();
  const mapSlot = (slot: WebsiteMediaSlotMapping): WebsiteMediaSlotView => ({
    ...slot,
    previewPath: slot.publicPath,
    mediaAssetPublicId: slot.proposedPublicId,
  });
  if (stored.length === 0) {
    const items = fallback.map(mapSlot);
    return sectionId ? items.filter((slot) => slotInSection(slot, sectionId)) : items;
  }
  const byKey = new Map(fallback.map((slot) => [slot.slotKey, slot]));
  const items = stored.map((doc) => {
    const key = String(doc.slotKey);
    const base = byKey.get(key);
    return {
      slotKey: key,
      publicPath: String(doc.publicPath ?? base?.publicPath ?? ""),
      page: String(doc.page ?? base?.page ?? ""),
      section: String(doc.section ?? base?.section ?? ""),
      contentModule: String(doc.contentModule ?? base?.contentModule ?? ""),
      slot: String(doc.slot ?? base?.slot ?? ""),
      displayOrder: typeof doc.displayOrder === "number" ? doc.displayOrder : base?.displayOrder,
      locale: (doc.locale as WebsiteMediaSlotMapping["locale"]) ?? base?.locale ?? "all",
      proposedPublicId: String(doc.mediaAssetPublicId ?? base?.proposedPublicId ?? ""),
      cloudinaryCategory: base?.cloudinaryCategory ?? "general",
      previewPath: String(doc.publicPath ?? base?.publicPath ?? ""),
      mediaAssetPublicId: doc.mediaAssetPublicId ? String(doc.mediaAssetPublicId) : base?.proposedPublicId,
    };
  });
  return sectionId ? items.filter((slot) => slotInSection(slot, sectionId)) : items;
}