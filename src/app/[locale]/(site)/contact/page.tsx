import { getTranslations, setRequestLocale } from "next-intl/server";
import type { LocalePageProps } from "@/types/page-props";
import { EnquiryModule } from "@/components/site/enquiry-module";
import { ContactEnquiryChapter, ContactClose, ContactWordmark } from "@/components/site/contact/contact-chapters";
import { ContactDirections, ContactMethods } from "@/components/site/contact/contact-details";
import { ContactFaq, type ContactFaqItem } from "@/components/site/contact/contact-faq";
import { ContactPageShell } from "@/components/site/contact/contact-page-shell";
import { ContactSpatialHero } from "@/components/site/contact/contact-spatial-hero";
import { girlPhoto } from "@/lib/content/girl-photos";
import { homePhoto } from "@/lib/content/home-photos";
import { publicText } from "@/lib/content/public-copy";
import { loadContactFaqItems } from "@/lib/contact/contact-faq-items";
import { JsonLd } from "@/components/seo/json-ld";
import { localeBreadcrumbJsonLd } from "@/lib/seo/breadcrumbs";
import { faqPageJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import { resolveContactMap } from "@/lib/maps/google-maps";
import { fallbackSiteSettings, getSiteSettings } from "@/server/repositories/site-settings";

export async function generateMetadata({ params }: LocalePageProps) {
  const { locale } = await params;
  const defaultImage = await loadDefaultSocialImage();
  return buildPageMetadata({
    locale,
    path: "/contact",
    titleKey: "Contact.title",
    descriptionKey: "Contact.faqLead",
    image: homePhoto("terrace"),
    defaultImage,
  });
}

export default async function ContactPage({ params }: LocalePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Contact");
  const enquiry = await getTranslations("Enquiry");
  const home = await getTranslations("Home");
  const nav = await getTranslations("Nav");

  const faqItems: ContactFaqItem[] = await loadContactFaqItems();
  const settings = await getSiteSettings().catch(() => fallbackSiteSettings);
  const lang = locale === "ru" ? "ru" : "en";
  const address = publicText(settings.address[lang], t("addressPending"));
  const map = resolveContactMap(settings.mapUrl);
  const brandName = publicText(settings.brandName[lang], "Peacock Beach Hotel");

  const methods = [
    { index: "01", label: t("address"), value: address, href: map.directionsUrl ?? undefined },
    ...(settings.whatsappE164
      ? [{ index: "02", label: enquiry("whatsapp"), value: settings.whatsappE164, href: `https://wa.me/${settings.whatsappE164.replace(/\D/g, "")}` }]
      : []),
    ...(settings.telegramUrl ? [{ index: "03", label: enquiry("telegram"), value: enquiry("telegram"), href: settings.telegramUrl }] : []),
  ];

  const structuredData = [
    faqPageJsonLd(faqItems.map((item) => ({ question: item.question, answer: item.answer }))),
    localeBreadcrumbJsonLd(locale, [
      { name: nav("home"), path: "" },
      { name: nav("contact"), path: "/contact" },
    ]),
  ];

  return (
    <ContactPageShell>
      <JsonLd data={structuredData} />
      <ContactSpatialHero
        scene="01"
        eyebrow={t("filmEyebrow")}
        location={home("eyebrow")}
        title={t("title")}
        address={address}
        line1={t("filmDisplayLine1")}
        line2={t("filmDisplayLine2")}
        support={t("filmSupport")}
        scrollLabel={t("scrollLabel")}
        images={{ coast: homePhoto("coast"), lounge: girlPhoto("oceanSuite"), terrace: homePhoto("terrace") }}
      />
      <ContactDirections
        scene="02"
        title={t("directions")}
        address={address}
        directionsLabel={t("directions")}
        mapPending={t("mapPending")}
        directionsUrl={map.directionsUrl}
        embedUrl={map.embedUrl}
        placeName={brandName}
        image={homePhoto("terrace")}
        alt={t("title")}
      />
      <ContactMethods scene="03" methods={methods} />
      <ContactFaq
        scene="04"
        eyebrow={home("questionsEyebrow")}
        title={t("faqTitle")}
        lead={t("faqLead")}
        items={faqItems}
      />
      <ContactEnquiryChapter scene="05" title={enquiry("title")} lede={enquiry("disclaimer")} image={girlPhoto("balconyCurtain")} alt={enquiry("title")}>
        <EnquiryModule locale={lang} />
      </ContactEnquiryChapter>
      <ContactClose
        scene="06"
        line1={t("filmClosingLine1")}
        line2={t("filmClosingLine2")}
        roomsHref={`/${locale}/rooms`}
        exploreRooms={home("exploreRooms")}
        disclaimer={`${nav("contact")} · ${enquiry("disclaimer")}`}
        image={homePhoto("beach")}
        alt={t("title")}
      />
      <ContactWordmark label={t("filmFooterLabel")} />
    </ContactPageShell>
  );
}
