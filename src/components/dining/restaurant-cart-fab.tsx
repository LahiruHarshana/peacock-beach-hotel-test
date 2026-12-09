"use client";

import { ChevronRight, ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";

function formatTotal(amount: number) {
  return amount.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export function RestaurantCartFab() {
  const t = useTranslations("Dining");
  const { itemCount, subtotal, currency, openDrawer } = useRestaurantCart();

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line/60 bg-paper px-4 py-3 text-canvas shadow-[0_-12px_40px_rgb(8_43_45_/_0.2)] pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        aria-label={t("openCart")}
      >
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas/15">
          <ShoppingBag className="h-5 w-5" aria-hidden />
          {itemCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-signal px-1 text-[0.6rem] font-semibold text-canvas">
              {itemCount}
            </span>
          ) : null}
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-[0.58rem] font-medium uppercase tracking-[0.2em]">{t("cart")}</span>
          <span className="mt-0.5 block text-base font-medium tabular-nums tracking-tight">
            {itemCount > 0 ? `${currency} ${formatTotal(subtotal)}` : "—"}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[0.58rem] font-medium uppercase tracking-[0.18em]">
          {t("openCart")}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </span>
      </button>

      <button
        type="button"
        onClick={openDrawer}
        className="fixed bottom-8 right-8 z-40 hidden max-w-[20rem] items-center gap-3 rounded-full bg-paper py-3 pl-4 pr-5 text-canvas shadow-[0_16px_48px_rgb(8_43_45_/_0.35)] transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal md:flex"
        aria-label={t("openCart")}
      >
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-canvas/15">
          <ShoppingBag className="h-5 w-5" aria-hidden />
          {itemCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-signal px-1 text-[0.6rem] font-semibold text-canvas">
              {itemCount}
            </span>
          ) : null}
        </span>
        <span className="min-w-0 text-left">
          <span className="block text-[0.58rem] font-medium uppercase tracking-[0.2em]">{t("cart")}</span>
          {itemCount > 0 ? (
            <span className="mt-0.5 block text-sm font-medium tabular-nums tracking-tight">
              {currency} {formatTotal(subtotal)}
            </span>
          ) : null}
        </span>
      </button>
    </>
  );
}