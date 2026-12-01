import type { SiteSettingsFields } from "@/lib/settings/site-settings-types";

export type { SiteSettingsFields };

/** Merge a partial patch into current settings (does not change version). */
export function mergeSiteSettingsPatch(
  current: SiteSettingsFields,
  patch: Partial<SiteSettingsFields>,
): SiteSettingsFields {
  return {
    brandName: patch.brandName ?? current.brandName,
    metaDescription: patch.metaDescription ?? current.metaDescription,
    whatsappE164: patch.whatsappE164 !== undefined ? patch.whatsappE164 : current.whatsappE164,
    telegramUrl: patch.telegramUrl !== undefined ? patch.telegramUrl : current.telegramUrl,
    address: patch.address ?? current.address,
    mapUrl: patch.mapUrl !== undefined ? patch.mapUrl : current.mapUrl,
    aboutBody: patch.aboutBody ?? current.aboutBody,
    restaurantIntro: patch.restaurantIntro ?? current.restaurantIntro,
    heroImagePublicId: patch.heroImagePublicId !== undefined ? patch.heroImagePublicId : current.heroImagePublicId,
    homeHeroTheme: patch.homeHeroTheme ?? current.homeHeroTheme,
    storyImagePublicId: patch.storyImagePublicId !== undefined ? patch.storyImagePublicId : current.storyImagePublicId,
    socialImagePublicId: patch.socialImagePublicId !== undefined ? patch.socialImagePublicId : current.socialImagePublicId,
    restaurantImagePublicId:
      patch.restaurantImagePublicId !== undefined ? patch.restaurantImagePublicId : current.restaurantImagePublicId,
    galleryRoomsImagePublicId:
      patch.galleryRoomsImagePublicId !== undefined ? patch.galleryRoomsImagePublicId : current.galleryRoomsImagePublicId,
    galleryRestaurantImagePublicId:
      patch.galleryRestaurantImagePublicId !== undefined
        ? patch.galleryRestaurantImagePublicId
        : current.galleryRestaurantImagePublicId,
    galleryEventsImagePublicId:
      patch.galleryEventsImagePublicId !== undefined ? patch.galleryEventsImagePublicId : current.galleryEventsImagePublicId,
    galleryAboutImagePublicId:
      patch.galleryAboutImagePublicId !== undefined ? patch.galleryAboutImagePublicId : current.galleryAboutImagePublicId,
    reviewsImagePublicId: patch.reviewsImagePublicId !== undefined ? patch.reviewsImagePublicId : current.reviewsImagePublicId,
    closerImagePublicId: patch.closerImagePublicId !== undefined ? patch.closerImagePublicId : current.closerImagePublicId,
  };
}

/** Keys touched by a patch object (top-level only). */
export function patchTouchedTopLevelKeys(patch: Record<string, unknown>): Set<string> {
  return new Set(Object.keys(patch).filter((k) => k !== "version"));
}

/** True when two patches both modify the same top-level key. */
export function patchesOverlap(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const ka = patchTouchedTopLevelKeys(a);
  const kb = patchTouchedTopLevelKeys(b);
  for (const key of ka) {
    if (kb.has(key)) return true;
  }
  return false;
}