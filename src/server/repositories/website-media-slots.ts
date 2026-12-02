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

export async function listWebsiteMediaSlotsForAdmin(): Promise<WebsiteMediaSlotView[]> {
  const fallback = buildWebsiteMediaSlotMappings();
  const db = await getDb();
  const stored = await db
    .collection(COLLECTIONS.websiteMediaSlotMappings)
    .find({})
    .sort({ slotKey: 1 })
    .limit(500)
    .toArray();
  if (stored.length === 0) {
    return fallback.map((slot) => ({
      ...slot,
      previewPath: slot.publicPath,
      mediaAssetPublicId: slot.proposedPublicId,
    }));
  }
  const byKey = new Map(fallback.map((slot) => [slot.slotKey, slot]));
  return stored.map((doc) => {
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
}