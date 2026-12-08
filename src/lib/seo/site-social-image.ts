import "server-only";
import { resolveCloudinarySeoImage } from "@/lib/seo/images";
import { fallbackSiteSettings, getSiteSettings } from "@/server/repositories/site-settings";

export async function loadDefaultSocialImage(): Promise<string | null> {
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  return resolveCloudinarySeoImage(settings.socialImagePublicId);
}