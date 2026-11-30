import { getTranslations } from "next-intl/server";
import { MenuGrid } from "@/components/dining/menu-grid";
import { RestaurantBody, RestaurantDisplayTitle, RestaurantSceneLabel } from "@/components/site/restaurant/restaurant-ui";

export async function RestaurantMenuSection({ scene }: { scene: string }) {
  const t = await getTranslations("Dining");

  return (
    <section
      id="menu"
      className="scroll-mt-24 border-y border-line bg-canvas/40 px-[5vw] py-16 md:px-[7vw] md:py-24"
    >
      <div className="mx-auto max-w-[82rem]">
        <div className="max-w-2xl">
          <RestaurantSceneLabel className="text-signal">{scene}</RestaurantSceneLabel>
          <RestaurantDisplayTitle as="h2" className="mt-3 text-[clamp(1.85rem,3.5vw,3.25rem)] leading-[0.95]">
            {t("menuTitle")}
          </RestaurantDisplayTitle>
          <RestaurantBody className="mt-4 text-sm leading-relaxed text-mist md:text-base">{t("menuLede")}</RestaurantBody>
          <p className="mt-3 inline-flex items-center rounded-full border border-line/70 bg-surface/50 px-4 py-2 text-xs leading-5 text-mist">
            {t("payLater")}
          </p>
        </div>
        <div className="mt-10 rounded-[1.75rem] bg-canvas/25 p-3 shadow-[inset_0_1px_0_rgb(255_255_255_/_0.06)] ring-1 ring-line/30 md:mt-12 md:p-6 lg:p-8">
          <MenuGrid compact />
        </div>
      </div>
    </section>
  );
}