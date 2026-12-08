import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getEnv } from "@/lib/env";
import { isPublicIndexingEnabled } from "@/lib/seo/indexing";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";
import { metaDescriptionFromText } from "@/lib/seo/meta-description";

type BuildArgs = {
  locale: string;
  path: string;
  title?: string;
  titleKey?: string;
  description?: string;
  descriptionKey?: string;
  image?: string | null;
  /** Used when `image` is not set (typically site social image). */
  defaultImage?: string | null;
  noindex?: boolean;
};

export function siteMetadataBase(): URL {
  return new URL(getEnv().APP_URL);
}

export function resolvePublicPageRobots(noindex?: boolean): Metadata["robots"] {
  if (noindex || !isPublicIndexingEnabled()) {
    return { index: false, follow: false };
  }
  return { index: true, follow: true };
}

function shareOgImages(image: string) {
  return [{ url: image, width: 1200, height: 630, alt: "Peacock Beach Hotel" }];
}

export async function buildPageMetadata({
  locale,
  path,
  title,
  titleKey,
  description,
  descriptionKey,
  image,
  defaultImage,
  noindex,
}: BuildArgs): Promise<Metadata> {
  let resolvedTitle = title;
  if (titleKey) {
    const [ns, key] = titleKey.split(".");
    const t = await getTranslations(ns);
    resolvedTitle = t(key);
  }

  let resolvedDescription = metaDescriptionFromText(description);
  if (!resolvedDescription && descriptionKey) {
    const [ns, key] = descriptionKey.split(".");
    const t = await getTranslations(ns);
    resolvedDescription = metaDescriptionFromText(t(key));
  }

  const appUrl = getEnv().APP_URL;
  const canonical = localeAbsoluteUrl(appUrl, locale, path);
  const languages: Record<string, string> = {
    en: localeAbsoluteUrl(appUrl, "en", path),
    ru: localeAbsoluteUrl(appUrl, "ru", path),
    "x-default": localeAbsoluteUrl(appUrl, "en", path),
  };

  const pageTitle =
    resolvedTitle && resolvedTitle !== "Peacock Beach Hotel"
      ? `${resolvedTitle} | Peacock Beach Hotel`
      : "Peacock Beach Hotel";

  const shareImage = image ?? defaultImage ?? null;

  const metadata: Metadata = {
    metadataBase: siteMetadataBase(),
    title: pageTitle,
    alternates: { canonical, languages },
    robots: resolvePublicPageRobots(noindex),
    openGraph: {
      title: pageTitle,
      ...(resolvedDescription ? { description: resolvedDescription } : {}),
      url: canonical,
      locale: locale === "ru" ? "ru_RU" : "en_US",
      alternateLocale: locale === "ru" ? ["en_US"] : ["ru_RU"],
      type: "website",
      siteName: "Peacock Beach Hotel",
      ...(shareImage ? { images: shareOgImages(shareImage) } : {}),
    },
    ...(shareImage
      ? {
          twitter: {
            card: "summary_large_image" as const,
            title: pageTitle,
            ...(resolvedDescription ? { description: resolvedDescription } : {}),
            images: [shareImage],
          },
        }
      : {
          twitter: {
            card: "summary" as const,
            title: pageTitle,
            ...(resolvedDescription ? { description: resolvedDescription } : {}),
          },
        }),
  };

  if (resolvedDescription) {
    metadata.description = resolvedDescription;
  }

  return metadata;
}