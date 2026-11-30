import { getTranslations } from "next-intl/server";
import { ReserveForm } from "@/components/dining/reserve-form";
import { RestaurantBody, RestaurantDisplayTitle, RestaurantSceneLabel } from "@/components/site/restaurant/restaurant-ui";

export async function RestaurantReserveSection({ scene }: { scene: string }) {
  const t = await getTranslations("Dining");

  return (
    <section
      id="reserve"
      className="scroll-mt-24 border-b border-line bg-canvas px-[5vw] py-20 md:px-[7vw] md:py-28"
    >
      <div className="mx-auto max-w-6xl">
        <RestaurantSceneLabel className="text-signal">{scene}</RestaurantSceneLabel>
        <RestaurantDisplayTitle as="h2" className="mt-4 text-[clamp(1.65rem,3.8vw,3.8rem)] leading-[0.95]">
          {t("reserveTitle")}
        </RestaurantDisplayTitle>
        <RestaurantBody className="mt-4 max-w-2xl text-xs md:text-base">{t("reserveLede")}</RestaurantBody>
        <div className="mt-12">
          <ReserveForm />
        </div>
      </div>
    </section>
  );
}