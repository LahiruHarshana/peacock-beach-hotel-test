import type { MetadataRoute } from "next";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";

const LOCALES = ["en", "ru"] as const;

export function localizedSitemapAlternates(
  appUrl: string,
  path: string,
): NonNullable<MetadataRoute.Sitemap[number]["alternates"]> {
  return {
    languages: {
      en: localeAbsoluteUrl(appUrl, "en", path),
      ru: localeAbsoluteUrl(appUrl, "ru", path),
      "x-default": localeAbsoluteUrl(appUrl, "en", path),
    },
  };
}

export function pushLocalizedStaticPaths(
  appUrl: string,
  entries: MetadataRoute.Sitemap,
  paths: string[],
) {
  for (const locale of LOCALES) {
    for (const path of paths) {
      entries.push({
        url: localeAbsoluteUrl(appUrl, locale, path),
        alternates: localizedSitemapAlternates(appUrl, path),
      });
    }
  }
}

export function pushLocalizedEntityPaths(
  appUrl: string,
  entries: MetadataRoute.Sitemap,
  pathSuffix: string,
) {
  for (const locale of LOCALES) {
    entries.push({
      url: localeAbsoluteUrl(appUrl, locale, pathSuffix),
      alternates: localizedSitemapAlternates(appUrl, pathSuffix),
    });
  }
}