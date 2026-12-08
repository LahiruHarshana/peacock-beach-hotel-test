import "server-only";
import type { ClientSession, Filter } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { SiteSettingsFields } from "@/lib/settings/site-settings-types";
import { normalizeSiteSettingsVersion, siteSettingsVersionFilter } from "@/lib/settings/site-settings-version";

export type SiteSettingsDoc = {
  _id: "main";
  version: number;
  brandName: { en: string; ru: string };
  whatsappE164: string | null;
  telegramUrl: string | null;
  address: { en: string; ru: string };
  mapUrl: string | null;
  metaDescription: { en: string; ru: string };
  aboutBody: { en: string; ru: string };
  restaurantIntro: { en: string; ru: string };
  heroImagePublicId: string | null;
  homeHeroTheme: "dark" | "light";
  storyImagePublicId: string | null;
  socialImagePublicId: string | null;
  restaurantImagePublicId: string | null;
  galleryRoomsImagePublicId: string | null;
  galleryRestaurantImagePublicId: string | null;
  galleryEventsImagePublicId: string | null;
  galleryAboutImagePublicId: string | null;
  reviewsImagePublicId: string | null;
  closerImagePublicId: string | null;
  lastUpdatedAt: Date;
};

export type SiteSettingsWriteInput = SiteSettingsFields;

export const fallbackSiteSettings: SiteSettingsDoc = {
  _id: "main",
  version: 1,
  brandName: {
    en: "Peacock Beach Hotel",
    ru: "Peacock Beach Hotel",
  },
  whatsappE164: "+94787866151",
  telegramUrl: null,
  address: {
    en: "CONTENT REQUIRED — Unawatuna address pending client approval",
    ru: "CONTENT REQUIRED — адрес Unawatuna ожидает подтверждения",
  },
  mapUrl: null,
  metaDescription: {
    en: "CONTENT REQUIRED — homepage description pending client approval.",
    ru: "CONTENT REQUIRED — описание главной страницы ожидает подтверждения.",
  },
  aboutBody: {
    en: "",
    ru: "",
  },
  restaurantIntro: {
    en: "",
    ru: "",
  },
  heroImagePublicId: null,
  homeHeroTheme: "light",
  storyImagePublicId: null,
  socialImagePublicId: null,
  restaurantImagePublicId: null,
  galleryRoomsImagePublicId: null,
  galleryRestaurantImagePublicId: null,
  galleryEventsImagePublicId: null,
  galleryAboutImagePublicId: null,
  reviewsImagePublicId: null,
  closerImagePublicId: null,
  lastUpdatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

export class SettingsVersionConflictError extends DomainError {
  constructor() {
    super("CONFLICT", "Settings were updated elsewhere. Refresh and try again.", 409);
  }
}

export async function updateSiteSettingsAtomic(
  fields: SiteSettingsWriteInput,
  expectedVersion: number,
  session?: ClientSession,
): Promise<SiteSettingsDoc> {
  const db = await getDb();
  const nextVersion = expectedVersion + 1;
  const update = {
    ...fields,
    version: nextVersion,
    lastUpdatedAt: new Date(),
  };
  const opts = session ? { session } : undefined;
  const result = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).updateOne(
    siteSettingsVersionFilter(expectedVersion) as Filter<SiteSettingsDoc>,
    { $set: update },
    opts,
  );
  if (result.matchedCount === 0) {
    throw new SettingsVersionConflictError();
  }
  return getSiteSettings();
}

/** @deprecated Use updateSiteSettingsAtomic with an expected version. */
export async function updateSiteSettings(input: SiteSettingsWriteInput) {
  const current = await getSiteSettings();
  return updateSiteSettingsAtomic(input, current.version);
}

export async function getSiteSettings(): Promise<SiteSettingsDoc> {
  const db = await getDb();
  const doc = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" });
  if (!doc) return fallbackSiteSettings;
  return {
    ...fallbackSiteSettings,
    ...doc,
    _id: "main",
    version: normalizeSiteSettingsVersion(doc.version),
  };
}