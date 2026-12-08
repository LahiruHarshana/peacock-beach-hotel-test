import { getEnv } from "@/lib/env";
import { breadcrumbJsonLd, type BreadcrumbItem } from "@/lib/seo/jsonld";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";

export function buildLocaleBreadcrumbItems(
  locale: string,
  items: { name: string; path?: string }[],
): BreadcrumbItem[] {
  const appUrl = getEnv().APP_URL;
  return items.map((item) => ({
    name: item.name,
    ...(item.path !== undefined ? { url: localeAbsoluteUrl(appUrl, locale, item.path) } : {}),
  }));
}

export function localeBreadcrumbJsonLd(locale: string, items: { name: string; path?: string }[]) {
  return breadcrumbJsonLd(buildLocaleBreadcrumbItems(locale, items));
}