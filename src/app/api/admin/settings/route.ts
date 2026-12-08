import { siteSettingsPatchSchema, siteSettingsUpdateSchema } from "@/lib/validation/schemas";
import { isSelectablePublicId } from "@/lib/media/policy";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { mergeSiteSettingsPatch } from "@/lib/settings/merge-site-settings";
import {
  getSiteSettings,
  SettingsVersionConflictError,
  updateSiteSettingsAtomic,
} from "@/server/repositories/site-settings";
import { runDirectEditWithRevision } from "@/server/services/direct-edit-with-revision";
import { assertRegisteredMediaActiveForReference } from "@/lib/media/media-reference-guard";

function validateImageIds(data: {
  heroImagePublicId: string | null;
  storyImagePublicId: string | null;
  socialImagePublicId: string | null;
  restaurantImagePublicId: string | null;
  galleryRoomsImagePublicId: string | null;
  galleryRestaurantImagePublicId: string | null;
  galleryEventsImagePublicId: string | null;
  galleryAboutImagePublicId: string | null;
  reviewsImagePublicId: string | null;
  closerImagePublicId: string | null;
}) {
  const imageIds = [
    data.heroImagePublicId,
    data.storyImagePublicId,
    data.socialImagePublicId,
    data.restaurantImagePublicId,
    data.galleryRoomsImagePublicId,
    data.galleryRestaurantImagePublicId,
    data.galleryEventsImagePublicId,
    data.galleryAboutImagePublicId,
    data.reviewsImagePublicId,
    data.closerImagePublicId,
  ];
  return imageIds.some((publicId) => publicId && !isSelectablePublicId(publicId));
}

function settingsPayload(settings: Awaited<ReturnType<typeof getSiteSettings>>) {
  return {
    version: settings.version,
    brandName: settings.brandName,
    metaDescription: settings.metaDescription,
    whatsappE164: settings.whatsappE164,
    telegramUrl: settings.telegramUrl,
    address: settings.address,
    mapUrl: settings.mapUrl,
    aboutBody: settings.aboutBody,
    restaurantIntro: settings.restaurantIntro,
    heroImagePublicId: settings.heroImagePublicId,
    homeHeroTheme: settings.homeHeroTheme,
    storyImagePublicId: settings.storyImagePublicId,
    socialImagePublicId: settings.socialImagePublicId,
    restaurantImagePublicId: settings.restaurantImagePublicId,
    galleryRoomsImagePublicId: settings.galleryRoomsImagePublicId,
    galleryRestaurantImagePublicId: settings.galleryRestaurantImagePublicId,
    galleryEventsImagePublicId: settings.galleryEventsImagePublicId,
    galleryAboutImagePublicId: settings.galleryAboutImagePublicId,
    reviewsImagePublicId: settings.reviewsImagePublicId,
    closerImagePublicId: settings.closerImagePublicId,
  };
}

export async function GET() {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("users:manage");
    const settings = await getSiteSettings();
    return jsonSuccess(settingsPayload(settings), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("users:manage", req);
    const parsed = siteSettingsPatchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Please review the highlighted fields.",
        requestId,
        422,
        parsed.error.flatten().fieldErrors as Record<string, string[]>,
      );
    }
    const { version: expectedVersion, ...patch } = parsed.data;
    const current = await getSiteSettings();
    if (current.version !== expectedVersion) {
      return jsonError(
        "CONFLICT",
        "Settings were updated elsewhere. Refresh and try again.",
        requestId,
        409,
      );
    }
    const merged = mergeSiteSettingsPatch(current, patch);
    const validated = siteSettingsUpdateSchema.safeParse({ ...merged, version: expectedVersion });
    if (!validated.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Merged settings failed validation.",
        requestId,
        422,
        validated.error.flatten().fieldErrors as Record<string, string[]>,
      );
    }
    const { version: _ignoredVersion, ...fields } = validated.data;
    void _ignoredVersion;
    if (validateImageIds(fields)) {
      return jsonError("FORBIDDEN", "An image is outside the active media namespace.", requestId, 403);
    }
    let savedVersion = expectedVersion + 1;
    await runDirectEditWithRevision({
      entityKey: "settings:main",
      actorId: user.id,
      summary: "settings.patch",
      mutate: async (session) => {
        await assertRegisteredMediaActiveForReference(
          [
            fields.heroImagePublicId,
            fields.storyImagePublicId,
            fields.socialImagePublicId,
            fields.restaurantImagePublicId,
            fields.galleryRoomsImagePublicId,
            fields.galleryRestaurantImagePublicId,
            fields.galleryEventsImagePublicId,
            fields.galleryAboutImagePublicId,
            fields.reviewsImagePublicId,
            fields.closerImagePublicId,
          ],
          { session },
        );
        const saved = await updateSiteSettingsAtomic(fields, expectedVersion, session);
        savedVersion = saved.version;
      },
      audit: {
        actorId: user.id,
        action: "settings.patch",
        targetType: "site_settings",
        targetId: "main",
        requestId,
        summary: "Patched public settings section",
      },
    });
    return jsonSuccess({ saved: true, version: savedVersion }, requestId);
  } catch (error) {
    if (error instanceof SettingsVersionConflictError) {
      return jsonError(error.code, error.message, requestId, error.status);
    }
    return mapThrownError(error, requestId);
  }
}

export async function PUT(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("users:manage", req);
    const parsed = siteSettingsUpdateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Please review the highlighted fields.",
        requestId,
        422,
        parsed.error.flatten().fieldErrors as Record<string, string[]>,
      );
    }
    const { version: expectedVersion, ...fields } = parsed.data;
    const current = await getSiteSettings();
    if (current.version !== expectedVersion) {
      return jsonError(
        "CONFLICT",
        "Settings were updated elsewhere. Refresh and try again.",
        requestId,
        409,
      );
    }
    if (validateImageIds(fields)) {
      return jsonError(
        "FORBIDDEN",
        "An image is outside the active media namespace.",
        requestId,
        403,
      );
    }
    let savedVersion = expectedVersion + 1;
    await runDirectEditWithRevision({
      entityKey: "settings:main",
      actorId: user.id,
      summary: "settings.update",
      mutate: async (session) => {
        await assertRegisteredMediaActiveForReference(
          [
            fields.heroImagePublicId,
            fields.storyImagePublicId,
            fields.socialImagePublicId,
            fields.restaurantImagePublicId,
            fields.galleryRoomsImagePublicId,
            fields.galleryRestaurantImagePublicId,
            fields.galleryEventsImagePublicId,
            fields.galleryAboutImagePublicId,
            fields.reviewsImagePublicId,
            fields.closerImagePublicId,
          ],
          { session },
        );
        const saved = await updateSiteSettingsAtomic(fields, expectedVersion, session);
        savedVersion = saved.version;
      },
      audit: {
        actorId: user.id,
        action: "settings.update",
        targetType: "site_settings",
        targetId: "main",
        requestId,
        summary: "Updated public contact settings",
      },
    });
    return jsonSuccess({ saved: true, version: savedVersion }, requestId);
  } catch (error) {
    if (error instanceof SettingsVersionConflictError) {
      return jsonError(error.code, error.message, requestId, error.status);
    }
    return mapThrownError(error, requestId);
  }
}