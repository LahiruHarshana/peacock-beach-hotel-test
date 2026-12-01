import { describe, expect, it } from "vitest";
import { mergeSiteSettingsPatch, patchesOverlap } from "@/lib/settings/merge-site-settings";
import { normalizeSiteSettingsVersion, siteSettingsVersionFilter } from "@/lib/settings/site-settings-version";
import type { SiteSettingsFields } from "@/lib/settings/site-settings-types";

const base: SiteSettingsFields = {
  brandName: { en: "Peacock", ru: "Павлин" },
  metaDescription: { en: "Beach hotel", ru: "Отель" },
  whatsappE164: null,
  telegramUrl: null,
  address: { en: "Unawatuna", ru: "Унаватуна" },
  mapUrl: null,
  aboutBody: { en: "", ru: "" },
  restaurantIntro: { en: "", ru: "" },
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
};

describe("site settings version", () => {
  it("defaults missing version to 1", () => {
    expect(normalizeSiteSettingsVersion(undefined)).toBe(1);
    expect(normalizeSiteSettingsVersion(0)).toBe(1);
    expect(normalizeSiteSettingsVersion(3)).toBe(3);
  });

  it("builds legacy-compatible filter for version 1", () => {
    const filter = siteSettingsVersionFilter(1);
    expect(filter._id).toBe("main");
    expect(filter.$or).toBeDefined();
  });

  it("builds exact filter for version > 1", () => {
    expect(siteSettingsVersionFilter(4)).toEqual({ _id: "main", version: 4 });
  });
});

describe("mergeSiteSettingsPatch", () => {
  it("preserves unrelated fields on section patch", () => {
    const merged = mergeSiteSettingsPatch(base, { whatsappE164: "+94111222333" });
    expect(merged.brandName.en).toBe("Peacock");
    expect(merged.whatsappE164).toBe("+94111222333");
    expect(merged.telegramUrl).toBeNull();
  });

  it("detects overlapping patch keys", () => {
    expect(patchesOverlap({ brandName: { en: "A", ru: "B" } }, { brandName: { en: "C", ru: "D" } })).toBe(true);
    expect(patchesOverlap({ whatsappE164: "+94111" }, { telegramUrl: "https://t.me/x" })).toBe(false);
  });
});