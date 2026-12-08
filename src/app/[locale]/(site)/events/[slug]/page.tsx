import { notFound } from "next/navigation";
import type { LocaleSlugPageProps } from "@/types/page-props";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { publicText } from "@/lib/content/public-copy";
import { EnquiryModule } from "@/components/site/enquiry-module";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { JsonLd } from "@/components/seo/json-ld";
import { localeBreadcrumbJsonLd } from "@/lib/seo/breadcrumbs";
import { getEnv } from "@/lib/env";
import { resolveCloudinarySeoImage } from "@/lib/seo/images";
import { eventJsonLd } from "@/lib/seo/jsonld";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import { fallbackSiteSettings, getSiteSettings } from "@/server/repositories/site-settings";
import { getPublishedEventBySlug } from "@/server/repositories/events";

export async function generateMetadata({ params }: LocaleSlugPageProps) {
  const { locale, slug } = await params;
  const event = await getPublishedEventBySlug(slug).catch(() => null);
  const lang = locale as "en" | "ru";
  const defaultImage = await loadDefaultSocialImage();
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const heroImage =
    event?.heroMedia?.resourceType === "image"
      ? resolveCloudinarySeoImage(event.heroMedia.publicId)
      : null;
  const image =
    heroImage ?? resolveCloudinarySeoImage(settings.galleryEventsImagePublicId) ?? defaultImage;
  return buildPageMetadata({
    locale,
    path: `/events/${slug}`,
    title: event?.title[lang] ?? "Event",
    description: event?.description[lang],
    image,
    defaultImage,
  });
}

export default async function EventDetailPage({ params }: LocaleSlugPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const nav = await getTranslations("Nav");
  const event = await getPublishedEventBySlug(slug).catch(() => null);
  if (!event) notFound();
  const lang = locale as "en" | "ru";
  const dates = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).formatRange(new Date(event.startAt), new Date(event.endAt));

  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const brandName = publicText(settings.brandName[lang], "Peacock Beach Hotel");
  const pageUrl = localeAbsoluteUrl(getEnv().APP_URL, locale, `/events/${slug}`);
  const structuredData = [
    eventJsonLd({
      name: event.title[lang],
      url: pageUrl,
      description: event.description[lang],
      startDate: new Date(event.startAt).toISOString(),
      endDate: new Date(event.endAt).toISOString(),
      locationName: brandName,
    }),
    localeBreadcrumbJsonLd(locale, [
      { name: nav("home"), path: "" },
      { name: nav("events") },
      { name: event.title[lang] },
    ]),
  ];

  return (
    <PageShell>
      <JsonLd data={structuredData} />
      <PageIntro eyebrow={nav("events")} title={event.title[lang]} lede={dates} />
      <div className="border-b border-line px-[5vw] pb-12">
        <p className="max-w-2xl text-base leading-7 text-mist">{event.description[lang]}</p>
      </div>
      <div className="px-[5vw] pb-20 pt-10">
        <EnquiryModule locale={lang} roomTitle={event.title[lang]} />
      </div>
    </PageShell>
  );
}
