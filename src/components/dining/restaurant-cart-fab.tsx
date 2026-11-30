"use client";

import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";

export function RestaurantCartFab() {
  const t = useTranslations("Dining");
  const { itemCount, openDrawer } = useRestaurantCart();

  return (
    <button
      type="button"
      onClick={openDrawer}
      className="fixed bottom-6 right-6 z-40 flex h-14 min-w-14 items-center justify-center gap-2 rounded-full bg-paper px-5 text-canvas shadow-[0_16px_48px_rgb(8_43_45_/_0.35)] transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal md:bottom-8 md:right-8"
      aria-label={t("openCart")}
    >
      <ShoppingBag className="h-5 w-5" aria-hidden />
      <span className="text-[0.58rem] font-medium uppercase tracking-[0.2em]">{t("cart")}</span>
      {itemCount > 0 ? (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-canvas text-[0.65rem] font-semibold text-paper">
          {itemCount}
        </span>
      ) : null}
    </button>
  );
}