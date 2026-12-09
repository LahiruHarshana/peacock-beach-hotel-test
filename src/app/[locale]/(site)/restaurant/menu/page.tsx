import { setRequestLocale, getTranslations } from "next-intl/server";
import { MenuOrder } from "@/components/dining/menu-order";
import { RestaurantMenuPdfSection } from "@/components/site/restaurant/restaurant-menu-pdf-section";
import { mapPublicMenuItems } from "@/lib/dining/public-menu";
import { listMenu } from "@/server/repositories/dining";
import { MenuHero, MenuPageShell } from "@/components/dining/menu-shell";
import { foodPhoto } from "@/lib/content/food-photos";
import { localeBreadcrumbJsonLd } from "@/lib/seo/breadcrumbs";
import { JsonLd } from "@/components/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { loadDefaultSocialImage } from "@/lib/seo/site-social-image";
import type { LocalePageProps } from "@/types/page-props";

export async function generateMetadata({ params }: LocalePageProps) {
  const { locale } = await params;
  const defaultImage = await loadDefaultSocialImage();
  return buildPageMetadata({
    locale,
    path: "/restaurant/menu",
    titleKey: "Dining.menuTitle",
    descriptionKey: "Dining.menuLede",
    image: foodPhoto("torchedCocktail"),
    defaultImage,
  });
}

export default async function MenuPage({ params }: LocalePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Dining");
  const restaurant = await getTranslations("Restaurant");
  const nav = await getTranslations("Nav");
  const menuItems = mapPublicMenuItems(await listMenu(true));
  const breadcrumbLd = localeBreadcrumbJsonLd(locale, [
    { name: nav("home"), path: "" },
    { name: nav("restaurant"), path: "/restaurant" },
    { name: t("menuTitle") },
  ]);

  return (
    <MenuPageShell>
      <JsonLd data={breadcrumbLd} />
      <MenuHero
        eyebrow={t("eyebrow")}
        title={t("menuTitle")}
        intro={t("menuLede")}
        image={foodPhoto("searedCatch")}
        alt={t("menuTitle")}
        backHref={`/${locale}/restaurant`}
        backLabel={restaurant("title")}
        scrollLabel={restaurant("scrollLabel")}
      />
      <RestaurantMenuPdfSection scene={t("menuPdfScene")} />
      <section className="border-t border-line bg-canvas px-[5vw] py-16 md:px-[7vw] md:py-24">
        <MenuOrder initialItems={menuItems} />
      </section>
    </MenuPageShell>
  );
}
