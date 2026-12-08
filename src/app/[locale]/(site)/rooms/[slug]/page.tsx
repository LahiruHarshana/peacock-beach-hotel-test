import { notFound } from "next/navigation";
import type { LocaleSlugPageProps } from "@/types/page-props";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { EnquiryModule } from "@/components/site/enquiry-module";
import { PageIntro, PageShell } from "@/components/site/page-intro";
import { HOME_PHOTOS } from "@/lib/content/home-photos";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary";
import { JsonLd } from "@/components/seo/json-ld";
import { localeBreadcrumbJsonLd } from "@/lib/seo/breadcrumbs";
import { getEnv } from "@/lib/env";
import { resolveCloudinarySeoImage } from "@/lib/seo/images";
import { hotelRoomJsonLd } from "@/lib/seo/jsonld";
import { localeAbsoluteUrl } from "@/lib/seo/locale-url";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import { getPublishedRoomBySlug, formatRoomPrice } from "@/server/repositories/rooms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: LocaleSlugPageProps) {
  const { locale, slug } = await params;
  const room = await getPublishedRoomBySlug(slug).catch(() => null);
  const lang = locale as "en" | "ru";
  const title = room?.name[lang] ?? "Room";
  const sorted = [...(room?.images ?? [])].sort((a, b) => a.order - b.order);
  const image = resolveCloudinarySeoImage(sorted[0]?.publicId);
  const defaultImage = await loadDefaultSocialImage();
  return buildPageMetadata({
    locale,
    path: `/rooms/${slug}`,
    title,
    description: room?.description[lang],
    image,
    defaultImage,
  });
}

export default async function RoomDetailPage({ params }: LocaleSlugPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Rooms");
  const home = await getTranslations("Home");
  const room = await getPublishedRoomBySlug(slug).catch(() => null);
  if (!room) notFound();
  const lang = locale as "en" | "ru";
  const uploaded = [...(room.images ?? [])]
    .sort((a, b) => b.order - a.order)
    .flatMap((image) => {
      try {
        return [{ src: cloudinaryImageUrl(image.publicId, 1800), alt: image.alt[lang] || room.name[lang] }];
      } catch {
        return [];
      }
    });
  const fallback = [HOME_PHOTOS.seaRoom, HOME_PHOTOS.balcony, HOME_PHOTOS.bedroom].map((src) => ({
    src,
    alt: room.name[lang],
  }));
  const photos = uploaded.length > 0 ? uploaded : fallback;
  const sortedImages = [...(room.images ?? [])].sort((a, b) => a.order - b.order);
  const pageUrl = localeAbsoluteUrl(getEnv().APP_URL, locale, `/rooms/${slug}`);
  const roomImage = resolveCloudinarySeoImage(sortedImages[0]?.publicId) ?? photos[0]?.src;
  const nav = await getTranslations("Nav");
  const structuredData = [
    hotelRoomJsonLd({
      name: room.name[lang],
      url: pageUrl,
      description: room.description[lang],
      image: roomImage,
      occupancy: room.capacity,
    }),
    localeBreadcrumbJsonLd(locale, [
      { name: nav("home"), path: "" },
      { name: nav("rooms"), path: "/rooms" },
      { name: room.name[lang] },
    ]),
  ];

  return (
    <PageShell>
      <JsonLd data={structuredData} />
      <PageIntro eyebrow={home("eyebrow")} title={room.name[lang]} lede={t("capacity", { count: room.capacity })} />

      <div className="grid gap-3 border-b border-line px-[5vw] pb-12 md:grid-cols-2">
        {photos.map((photo, index) => (
          <div
            key={photo.src}
            className={`relative overflow-hidden bg-surface ${index === 0 ? "min-h-[22rem] md:col-span-2 md:min-h-[32rem]" : "min-h-[16rem]"}`}
          >
            <Image
              src={photo.src}
              alt={photo.alt}
              fill
              className="object-cover"
              sizes={index === 0 ? "92vw" : "(min-width: 768px) 45vw, 92vw"}
              priority={index === 0}
            />
          </div>
        ))}
      </div>

      <div className="grid gap-12 border-b border-line px-[5vw] pb-12 lg:grid-cols-[1.2fr_0.8fr]">
        <p className="text-base leading-7 tracking-[-0.02em] text-mist">{room.description[lang]}</p>
        <aside>
          <p className="text-xs font-medium uppercase tracking-[0.14rem] text-mist">{formatRoomPrice(room, lang)}</p>
          <h2 className="mt-6 text-xl font-medium tracking-[-0.03em]">{t("detailAmenities")}</h2>
          <ul className="mt-4 border-t border-line text-sm text-paper">
            {room.amenities.map((item) => (
              <li key={item} className="border-b border-line py-3">
                {item}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div id="enquiry" className="scroll-mt-28 px-[5vw] pb-20 pt-10">
        <EnquiryModule locale={lang} roomSlug={room.slug} roomTitle={room.name[lang]} maxGuests={room.capacity} />
      </div>
    </PageShell>
  );
}
