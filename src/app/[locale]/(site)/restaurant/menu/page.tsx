import { setRequestLocale, getTranslations } from "next-intl/server";
import { MenuOrder } from "@/components/dining/menu-order";
import { mapPublicMenuItems } from "@/lib/dining/public-menu";
import { listMenu } from "@/server/repositories/dining";
import { MenuHero, MenuPageShell } from "@/components/dining/menu-shell";
import { foodPhoto } from "@/lib/content/food-photos";
import { buildPageMetadata } from "@/lib/seo/metadata";
import type { LocalePageProps } from "@/types/page-props";

export async function generateMetadata({ params }: LocalePageProps) {
  const { locale } = await params;
  return buildPageMetadata({ locale, path: "/restaurant/menu", titleKey: "Dining.menuTitle" });
}

export default async function MenuPage({ params }: LocalePageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Dining");
  const restaurant = await getTranslations("Restaurant");
  const menuItems = mapPublicMenuItems(await listMenu(true));

  return (
    <MenuPageShell>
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
      <section className="border-t border-line bg-canvas px-[5vw] py-16 md:px-[7vw] md:py-24">
        <MenuOrder initialItems={menuItems} />
      </section>
    </MenuPageShell>
  );
}
