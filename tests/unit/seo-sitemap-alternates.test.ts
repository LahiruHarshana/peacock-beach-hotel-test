import { describe, expect, it } from "vitest";
import { localizedSitemapAlternates } from "@/lib/seo/sitemap-alternates";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";

describe("localizedSitemapAlternates", () => {
  it("includes en, ru, and x-default hreflang URLs", () => {
    const appUrl = "https://peacock.example";
    const alternates = localizedSitemapAlternates(appUrl, "/rooms");
    expect(alternates.languages).toEqual({
      en: localeAbsoluteUrl(appUrl, "en", "/rooms"),
      ru: localeAbsoluteUrl(appUrl, "ru", "/rooms"),
      "x-default": localeAbsoluteUrl(appUrl, "en", "/rooms"),
    });
  });
});