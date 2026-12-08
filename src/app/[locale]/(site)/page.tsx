import { getTranslations, setRequestLocale } from "next-intl/server";
import { HomeHeroThemeSync } from "@/components/hero/HomeHeroThemeSync";
import { TypographyMaskHero } from "@/components/hero/TypographyMaskHero";
import { AboutIntroScene } from "@/components/site/about/about-intro-scene";
import { AboutStoryStage } from "@/components/site/about/about-story-stage";
import { UnpublishedNotice } from "@/components/site/content-required-banner";
import { EventEnquiryScene } from "@/components/site/events/event-enquiry-scene";
import { EventPublicationScene } from "@/components/site/events/event-publication-scene";
import { PastEventsArchive } from "@/components/site/events/past-events-archive";
import type { PublicEventCard } from "@/components/site/events/types";
import { UpcomingEvents } from "@/components/site/events/upcoming-events";
import { HomeBleedPlate } from "@/components/site/home/home-bleed-plate";
import { HomeExperienceStage } from "@/components/site/home/home-experience-stage";
import { HomePageShell } from "@/components/site/home/home-page-shell";
import { HomeReviewsCloser } from "@/components/site/home/home-reviews-closer";
import { HomeRoomsReel } from "@/components/site/home/home-rooms-reel";
import { HomeStatementPin } from "@/components/site/home/home-statement-pin";
import type { HomeExperienceLayer, HomeRoomCard } from "@/components/site/home/types";
import { GuestVoices } from "@/components/site/reviews/guest-voices";
import { ReviewSubmissionSection } from "@/components/site/reviews/review-submission-section";
import { ReviewsProcessScene } from "@/components/site/reviews/reviews-process-scene";
import { ReviewsTransparencyFaq } from "@/components/site/reviews/reviews-transparency-faq";
import type { PublicReview } from "@/components/site/reviews/types";
import { resolveHomeHeroTheme } from "@/lib/content/home-hero";
import { girlPhoto } from "@/lib/content/girl-photos";
import { homePhoto } from "@/lib/content/home-photos";
import { siteImage } from "@/lib/content/site-images";
import { ROOM_HIGHLIGHT_IMAGES, roomHighlightImage } from "@/lib/content/room-highlight-photos";
import { isPlaceholderCopy, publicText } from "@/lib/content/public-copy";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary";
import { getEnv } from "@/lib/env";
import { JsonLd } from "@/components/seo/json-ld";
import { lodgingJsonLd } from "@/lib/seo/jsonld";
import { resolveCloudinarySeoImage } from "@/lib/seo/images";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import { listPublishedEvents } from "@/server/repositories/events";
import { listApprovedReviews } from "@/server/repositories/reviews";
import { formatRoomPrice, listPublishedRooms } from "@/server/repositories/rooms";
import { fallbackSiteSettings, getSiteSettings } from "@/server/repositories/site-settings";

import type { LocalePageProps } from "@/types/page-props";

function formatEventRange(locale: string, startAt: Date, endAt: Date) {
  return new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).formatRange(new Date(startAt), new Date(endAt));
}

export async function generateMetadata({ params }: LocalePageProps) {
  const { locale } = await params;
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const lang = locale === "ru" ? "ru" : "en";
  const description = isPlaceholderCopy(settings.metaDescription[lang])
    ? undefined
    : settings.metaDescription[lang];
  const defaultImage = await loadDefaultSocialImage();
  const image =
    resolveCloudinarySeoImage(settings.socialImagePublicId) ?? defaultImage;
  return buildPageMetadata({
    locale,
    path: "",
    titleKey: "Home.title",
    description,
    image,
    defaultImage,
  });
}

export default async function HomePage({ params }: LocalePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const common = await getTranslations("Common");
  const nav = await getTranslations("Nav");
  const enquiry = await getTranslations("Enquiry");
  const contact = await getTranslations("Contact");
  const roomsCopy = await getTranslations("Rooms");
  const about = await getTranslations("About");
  const eventsT = await getTranslations("Events");
  const reviewsT = await getTranslations("Reviews");

  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const lang = locale === "ru" ? "ru" : "en";
  const homeUrl = localeAbsoluteUrl(getEnv().APP_URL, locale);
  const jsonLd = lodgingJsonLd({
    name: settings.brandName[lang],
    url: homeUrl,
    description: settings.metaDescription[lang],
    address: settings.address[lang],
    image: resolveCloudinarySeoImage(settings.socialImagePublicId),
    telephone: settings.whatsappE164,
  });

  const now = new Date();

  const [rooms, approvedReviews, publishedEvents] = await Promise.all([
    listPublishedRooms(8).catch(() => []),
    listApprovedReviews().catch(() => []),
    listPublishedEvents().catch(() => []),
  ]);

  const reviewsPreview = approvedReviews.slice(0, 3);
  const publicReviews: PublicReview[] = approvedReviews.map((review) => ({
    id: String(review._id),
    authorDisplayName: review.authorDisplayName,
    text: review.text,
    rating: typeof review.rating === "number" ? review.rating : undefined,
    ratingLabel: typeof review.rating === "number" ? reviewsT("ratingOfFive", { rating: review.rating }) : undefined,
  }));

  const toEventCard = (event: (typeof publishedEvents)[number]): PublicEventCard => {
    let imageSrc: string | null = null;
    if (event.heroMedia?.resourceType === "image") {
      try {
        imageSrc = cloudinaryImageUrl(event.heroMedia.publicId, 1400);
      } catch {
        imageSrc = null;
      }
    }
    return {
      slug: event.slug,
      title: event.title[lang],
      description: event.description[lang],
      dateLabel: formatEventRange(locale, event.startAt, event.endAt),
      imageSrc,
    };
  };

  const upcomingEvents = publishedEvents.filter((event) => new Date(event.endAt) >= now).map(toEventCard);
  const pastEvents = publishedEvents.filter((event) => new Date(event.endAt) < now).map(toEventCard);
  const eventsAlt = eventsT("title");

  const aboutBody = publicText(settings.aboutBody[lang], about("body"));
  const aboutUnpublished = aboutBody === about("body");
  const sceneIntro = `02 · ${about("coastTitle").toUpperCase()}`;
  const sceneHospitality = "03";
  const reviewAlt = reviewsT("title");
  const reviewSteps = [
    { index: "01", text: reviewsT("howPointOne") },
    { index: "02", text: reviewsT("howPointTwo") },
    { index: "03", text: reviewsT("howPointThree") },
  ];

  const experienceLayers: HomeExperienceLayer[] = [
    {
      key: "rooms",
      index: "01",
      label: nav("rooms"),
      title: t("roomsTitle"),
      image: siteImage("oceanBedroom"),
      alt: t("roomsTitle"),
      href: `/${locale}/rooms`,
      cta: common("viewAllRooms"),
    },
    {
      key: "restaurant",
      index: "02",
      label: nav("restaurant"),
      title: t("restaurantTitle"),
      image: siteImage("terraceSunset"),
      alt: t("restaurantTitle"),
      href: `/${locale}/restaurant`,
      cta: common("learnMoreRestaurant"),
    },
    {
      key: "events",
      index: "03",
      label: nav("events"),
      title: t("eventsTitle"),
      image: siteImage("beachPergola"),
      alt: t("eventsTitle"),
      href: `/${locale}#events`,
      cta: nav("events"),
    },
  ];

  const indexRows: HomeRoomCard[] = rooms.map((room, index) => {
    const image = roomHighlightImage(index);
    const alt = room.name[lang];
    const price = room.priceDisplay == null ? common("askForRates") : formatRoomPrice(room, lang);
    return {
      index: String(index + 1).padStart(2, "0"),
      title: room.name[lang],
      meta: price,
      href: `/${locale}/rooms/${room.slug}`,
      image,
      alt,
    };
  });

  const roomCards: HomeRoomCard[] =
    indexRows.length > 0
      ? indexRows
      : ROOM_HIGHLIGHT_IMAGES.map((image, index) => ({
          index: String(index + 1).padStart(2, "0"),
          title: t("roomsTitle"),
          meta: common("askForRates"),
          href: `/${locale}/rooms`,
          image,
          alt: t("roomsTitle"),
        }));

  const address = publicText(settings.address[lang], contact("addressPending"));
  const homeHeroTheme = resolveHomeHeroTheme(settings.homeHeroTheme);
  const storyPlate = siteImage("beachPavilion");
  const closerPlate = siteImage("loungeCoffee");
  const homeAnchor = `/${locale}`;

  return (
    <>
      <JsonLd data={jsonLd} />
      <HomeHeroThemeSync theme={homeHeroTheme} />
      <TypographyMaskHero
        theme={homeHeroTheme}
        image={homePhoto("hero")}
        alt={settings.brandName[lang]}
        pageTitle={t("title")}
        wordmark="peacock"
        description={t("heroDescription")}
        columns={[
          { index: "01", label: t("heroColAccommodation"), href: `/${locale}/rooms` },
          { index: "02", label: t("heroColDining"), href: `/${locale}/restaurant` },
          { index: "03", label: t("heroColExperiences"), href: `${homeAnchor}#events` },
        ]}
        exploreLabel={t("exploreRooms")}
        exploreHref={`/${locale}/rooms`}
        enquireLabel={t("heroEnquireShort")}
        enquireHref={`/${locale}/rooms#enquiry`}
      />
      <HomePageShell>
        <HomeStatementPin
          plateUrl={storyPlate}
          secondaryUrl={girlPhoto("balconyCurtain")}
          detailUrl={siteImage("oceanTubBalcony")}
          plateAlt={settings.brandName[lang]}
          lineOne={`${t("sceneCoastLead")} ${t("sceneCoastEmphasis")}.`}
          lineTwo={`${t("sceneStayLead")} ${t("sceneStayEmphasis")}.`}
          body={t("subtitle")}
          cta={t("exploreRooms")}
          href={`/${locale}/rooms`}
        />
        {aboutUnpublished ? (
          <div className="border-y border-line bg-canvas px-[5vw] py-4 md:px-[7vw]">
            <UnpublishedNotice label={common("unpublished")} />
          </div>
        ) : null}
        <AboutIntroScene
          anchorId="story"
          sceneTag={sceneIntro}
          headline={about("coastTitle")}
          statement={t("heroDescription")}
          image={homePhoto("coast")}
          alt={about("coastTitle")}
        />
        <AboutStoryStage
          sceneTag={sceneHospitality}
          eyebrow={about("hospitalityEyebrow")}
          headline={t("trustTitle")}
          body={aboutBody}
          mainUrl={siteImage("thatchedLounge")}
          secondaryUrl={siteImage("loungeCoffee")}
          detailUrl={girlPhoto("soakingTub")}
          mainAlt={about("title")}
        />
        <HomeExperienceStage tag={t("experienceLabel")} layers={experienceLayers} />
        <div id="events" className="scroll-mt-24">
          <EventPublicationScene
            scene="03"
            kicker={t("eventsTitle")}
            title={eventsT("publishTitle")}
            body={eventsT("publishBody")}
            steps={[
              { index: "01", text: eventsT("publishPointOne") },
              { index: "02", text: eventsT("publishPointTwo") },
              { index: "03", text: eventsT("publishPointThree") },
            ]}
          />
          <UpcomingEvents
            scene="04"
            heading={eventsT("upcoming")}
            intro={eventsT("upcomingIntro")}
            emptyPrimary={common("emptyEvents")}
            emptySecondary={eventsT("emptyFollowUp")}
            emptyDisplay={eventsT("emptyDisplay")}
            viewLabel={eventsT("viewEvent")}
            locale={locale}
            events={upcomingEvents}
            atmosphereSrc={homePhoto("terrace")}
            atmosphereAlt={eventsAlt}
          />
          <PastEventsArchive
            scene="06"
            heading={eventsT("past")}
            intro={eventsT("pastIntro")}
            display={eventsT("pastDisplay")}
            viewLabel={eventsT("viewEvent")}
            locale={locale}
            events={pastEvents}
          />
          <EventEnquiryScene
            scene="07"
            title={eventsT("enquireTitle")}
            body={eventsT("enquireBody")}
            contactHref={`/${locale}/contact`}
            contactCta={eventsT("contactCta")}
            roomsHref={`/${locale}/rooms`}
            exploreRooms={t("exploreRooms")}
            disclaimer={enquiry("disclaimer")}
            image={siteImage("oceanTubBalcony")}
            alt={eventsAlt}
          />
        </div>
        <HomeBleedPlate
          kicker={t("experienceLabel")}
          title={`${t("sceneTasteLead")} ${t("sceneTasteEmphasis")}.`}
          image={siteImage("cafeBreakfast")}
          alt={t("restaurantTitle")}
        />
        <HomeRoomsReel
          tag={nav("rooms")}
          title={t("findStay")}
          lead={roomsCopy("intro")}
          allHref={`/${locale}/rooms`}
          allLabel={common("viewAllRooms")}
          cards={roomCards.slice(0, ROOM_HIGHLIGHT_IMAGES.length)}
        />
        <HomeReviewsCloser
          reviewsTitle={t("reviewsTitle")}
          reviewsHref={`${homeAnchor}#guest-voices`}
          reviewsLabel={nav("reviews")}
          emptyReviews={common("emptyReviews")}
          reviews={reviewsPreview.map((review) => ({
            id: String(review._id),
            text: review.text,
            author: review.authorDisplayName,
          }))}
          enquireTitle={t("enquireStay")}
          address={address}
          disclaimer={enquiry("disclaimer")}
          contactHref={`/${locale}/contact`}
          contactLabel={contact("title")}
          whatsappHref={settings.whatsappE164 ? `https://wa.me/${settings.whatsappE164.replace(/\D/g, "")}` : null}
          whatsappLabel={enquiry("whatsapp")}
          telegramHref={settings.telegramUrl ?? null}
          telegramLabel={enquiry("telegram")}
          plateUrl={closerPlate}
          plateAlt={settings.brandName[lang]}
        />
        <ReviewsProcessScene scene="03" title={reviewsT("howTitle")} body={reviewsT("howBody")} steps={reviewSteps} />
        <GuestVoices
          scene="04"
          kicker={reviewsT("voicesKicker")}
          title={reviewsT("voicesTitle")}
          sideNote={reviewsT("intro")}
          emptyPrimary={common("emptyReviews")}
          emptySecondary={reviewsT("voicesEmptyNote")}
          shareCta={reviewsT("emptyShareCta")}
          submitHref={`${homeAnchor}#submit-review`}
          reviews={publicReviews}
          prevLabel={reviewsT("reviewPrev")}
          nextLabel={reviewsT("reviewNext")}
        />
        <ReviewsTransparencyFaq
          scene="05"
          questionsEyebrow={t("questionsEyebrow")}
          transparencyHeading={reviewsT("transparencyHeading")}
          transparencyNote={reviewsT("howBody")}
          question={t("questionReviews")}
          answer={reviewsT("faqAnswer")}
        />
        <ReviewSubmissionSection
          scene="06"
          submitTitle={reviewsT("submitTitle")}
          submitLede={reviewsT("submitLede")}
          image={homePhoto("balcony")}
          alt={reviewAlt}
          locale={lang}
        />
      </HomePageShell>
    </>
  );
}