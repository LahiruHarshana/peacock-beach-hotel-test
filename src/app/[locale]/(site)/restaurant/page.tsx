import { getTranslations, setRequestLocale } from "next-intl/server";
import type { LocalePageProps } from "@/types/page-props";
import { UnpublishedNotice } from "@/components/site/content-required-banner";
import { RestaurantBeachfrontScene } from "@/components/site/restaurant/restaurant-beachfront";
import { RestaurantClosingScene } from "@/components/site/restaurant/restaurant-closing";
import { RestaurantDayDuskScene } from "@/components/site/restaurant/restaurant-day-dusk";
import { RestaurantFlavoursScene } from "@/components/site/restaurant/restaurant-flavours";
import { RestaurantFooterTransition } from "@/components/site/restaurant/restaurant-footer-transition";
import { RestaurantGallery } from "@/components/site/restaurant/restaurant-gallery";
import { RestaurantHero } from "@/components/site/restaurant/restaurant-hero";
import { RestaurantIntro } from "@/components/site/restaurant/restaurant-intro";
import { RestaurantMaterialsScene } from "@/components/site/restaurant/restaurant-materials";
import { RestaurantMenuPdfSection } from "@/components/site/restaurant/restaurant-menu-pdf-section";
import { RestaurantMenuSection } from "@/components/site/restaurant/restaurant-menu-section";
import { RestaurantReserveSection } from "@/components/site/restaurant/restaurant-reserve-section";
import { RestaurantPageShell } from "@/components/site/restaurant/restaurant-page-shell";
import { foodPhoto } from "@/lib/content/food-photos";
import { girlPhoto } from "@/lib/content/girl-photos";
import { homePhoto } from "@/lib/content/home-photos";
import { siteImage } from "@/lib/content/site-images";
import { publicText } from "@/lib/content/public-copy";
import { JsonLd } from "@/components/seo/json-ld";
import { localeBreadcrumbJsonLd } from "@/lib/seo/breadcrumbs";
import { getEnv } from "@/lib/env";
import { resolveCloudinarySeoImage } from "@/lib/seo/images";
import { restaurantJsonLd } from "@/lib/seo/jsonld";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import { fallbackSiteSettings, getSiteSettings } from "@/server/repositories/site-settings";

export async function generateMetadata({ params }: LocalePageProps) {
  const { locale } = await params;
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const lang = locale === "ru" ? "ru" : "en";
  const approvedIntro = publicText(settings.restaurantIntro[lang], "");
  const defaultImage = await loadDefaultSocialImage();
  const image = resolveCloudinarySeoImage(settings.restaurantImagePublicId) ?? defaultImage;
  return buildPageMetadata({
    locale,
    path: "/restaurant",
    titleKey: "Restaurant.title",
    description: approvedIntro || undefined,
    descriptionKey: approvedIntro ? undefined : "Restaurant.filmHeroSupport",
    image,
    defaultImage,
  });
}

export default async function RestaurantPage({ params }: LocalePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Restaurant");
  const dining = await getTranslations("Dining");
  const common = await getTranslations("Common");
  const home = await getTranslations("Home");
  const nav = await getTranslations("Nav");
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const lang = locale === "ru" ? "ru" : "en";
  const intro = publicText(settings.restaurantIntro[lang], t("intro"));
  const bodyForIntro = intro !== t("intro") ? intro : home("restaurantBody");
  const unpublished = intro === t("intro");

  const base = `/${locale}/restaurant`;
  const sceneDining = `01 · ${nav("restaurant").toUpperCase()}`;
  const sceneIntro = "02";
  const sceneMaterials = "03";
  const sceneFlavours = "04";
  const sceneBeach = "05";
  const sceneDayDusk = "06";
  const sceneMenu = "07";
  const sceneReserve = "08";
  const sceneGallery = "09";
  const sceneClosing = "10";

  const galleryImages = [
    { src: foodPhoto("kitchenFlame"), alt: t("title"), wide: true },
    { src: foodPhoto("platedMedallion"), alt: t("title") },
    { src: foodPhoto("torchedCocktail"), alt: t("title"), wide: true },
    { src: foodPhoto("skilletToss"), alt: t("title") },
    { src: foodPhoto("searedSalmon"), alt: t("title") },
  ];

  const materialImages = [
    { src: foodPhoto("kitchenFlame"), alt: t("title") },
    { src: foodPhoto("searedCatch"), alt: t("title") },
    { src: siteImage("thatchedLounge"), alt: t("title") },
    { src: foodPhoto("searedSalmon"), alt: t("title") },
  ];

  const restaurantUrl = localeAbsoluteUrl(getEnv().APP_URL, locale, "/restaurant");
  const brandName = publicText(settings.brandName[lang], t("title"));
  const schemaIntro = publicText(settings.restaurantIntro[lang], "");
  const structuredData = [
    restaurantJsonLd({
      name: `${t("title")} · ${brandName}`,
      url: restaurantUrl,
      description: schemaIntro || t("filmHeroSupport"),
      image: resolveCloudinarySeoImage(settings.restaurantImagePublicId),
    }),
    localeBreadcrumbJsonLd(locale, [
      { name: nav("home"), path: "" },
      { name: nav("restaurant"), path: "/restaurant" },
    ]),
  ];

  return (
    <RestaurantPageShell>
      <JsonLd data={structuredData} />
      <RestaurantHero
        scene={sceneDining}
        eyebrow={t("filmEyebrow")}
        line1={t("filmHeroLine1")}
        line2={t("filmHeroLine2")}
        support={t("filmHeroSupport")}
        scrollLabel={t("scrollLabel")}
        menuHref={`${base}#menu`}
        menuCta={dining("menuTitle")}
        image={homePhoto("lounge")}
        alt={t("title")}
      />
      {unpublished ? (
        <div className="border-y border-line bg-canvas px-[5vw] py-4 md:px-[7vw]">
          <UnpublishedNotice label={common("unpublished")} />
        </div>
      ) : null}
        <RestaurantIntro
          scene={sceneIntro}
          line1={t("filmIntroLine1")}
          line2={t("filmIntroLine2")}
          body={bodyForIntro}
          heroImage={siteImage("terraceMorning")}
          detailImage={foodPhoto("platedMedallion")}
          alt={t("title")}
          detailAlt={t("title")}
        />
        <RestaurantMaterialsScene
          scene={sceneMaterials}
          line1={t("filmMaterialsLine1")}
          line2={t("filmMaterialsLine2")}
          body={t("filmMaterialsBody")}
          images={materialImages}
        />
        <RestaurantFlavoursScene
          scene={sceneFlavours}
          title={t("filmFlavoursTitle")}
          body={t("filmFlavoursBody")}
          menuHref={`${base}#menu`}
          menuCta={dining("menuTitle")}
          image={foodPhoto("searedCatch")}
          alt={t("title")}
        />
        <RestaurantBeachfrontScene
          scene={sceneBeach}
          line1={t("filmBeachLine1")}
          line2={t("filmBeachLine2")}
          caption={t("filmBeachCaption")}
          image={girlPhoto("beachfrontDining")}
          alt={t("title")}
        />
        <RestaurantDayDuskScene
          scene={sceneDayDusk}
          dayLabel={t("filmDayLabel")}
          duskLabel={t("filmDuskLabel")}
          line1={t("filmDuskLine1")}
          line2={t("filmDuskLine2")}
          dayImage={siteImage("cafeBreakfast")}
          duskImage={foodPhoto("torchedCocktail")}
          altDay={t("title")}
          altDusk={t("title")}
        />
        <RestaurantMenuPdfSection scene={dining("menuPdfScene")} />
        <RestaurantMenuSection scene={sceneMenu} />
        <RestaurantReserveSection scene={sceneReserve} />
        <RestaurantGallery scene={sceneGallery} title={t("filmGalleryTitle")} images={galleryImages} />
        <RestaurantClosingScene
          scene={sceneClosing}
          title={t("filmClosingTitle")}
          body={t("filmClosingBody")}
          menuHref={`${base}#menu`}
          reserveHref={`${base}/reserve`}
          menuCta={dining("menuTitle")}
          reserveCta={dining("reserveCta")}
          image={girlPhoto("pavilionLunch")}
          alt={t("title")}
        />
      <RestaurantFooterTransition closingLabel={t("filmFooterLabel")} />
    </RestaurantPageShell>
  );
}