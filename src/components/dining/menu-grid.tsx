"use client";

import Image from "next/image";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCinematic } from "@/components/site/motion/use-cinematic";
import { MOTION } from "@/components/site/motion/home/constants";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";
import type { CartSelection, PublicMenuItem } from "@/components/dining/restaurant-cart-types";

const selectField =
  "mt-1.5 h-10 w-full appearance-none rounded-lg border border-line/80 bg-canvas px-2.5 text-xs text-paper shadow-[inset_0_1px_0_rgb(255_255_255_/_0.04)] transition-[border-color,box-shadow] focus:border-signal focus:outline-none focus:ring-2 focus:ring-signal/20 sm:mt-2.5 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm";

export function MenuGrid({
  compact = false,
  initialItems,
}: {
  compact?: boolean;
  initialItems?: PublicMenuItem[];
}) {
  const t = useTranslations("Dining");
  const locale = useLocale() === "ru" ? "ru" : "en";
  const { addItem } = useRestaurantCart();
  const root = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<PublicMenuItem[]>(initialItems ?? []);
  const [activeCategory, setActiveCategory] = useState<"all" | "food" | "drink">("all");
  const [empty, setEmpty] = useState(initialItems ? initialItems.length === 0 : false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  useEffect(() => {
    if (initialItems) return;
    void fetch("/api/dining/menu")
      .then(async (response) => {
        const body = await response.json();
        if (body.ok) {
          setItems(body.data as PublicMenuItem[]);
          setEmpty(body.data.length === 0);
        } else {
          setEmpty(true);
        }
      })
      .catch(() => setEmpty(true));
  }, [initialItems]);

  const visibleItems = useMemo(() => {
    if (activeCategory === "all") return items;
    return items.filter((item) => item.category === activeCategory);
  }, [activeCategory, items]);

  const animateCards = useCallback((gsap: typeof import("gsap").default) => {
    const container = root.current;
    if (!container) return;
    const cards = gsap.utils.toArray<HTMLElement>("[data-menu-card]", container);
    if (cards.length === 0) return;
    cards.forEach((card, index) => {
      gsap.fromTo(
        card,
        { y: 20, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.55,
          ease: "power2.out",
          delay: Math.min(index * 0.035, 0.25),
          scrollTrigger: compact
            ? undefined
            : {
                trigger: card,
                scroller: document.documentElement,
                start: "top 92%",
                toggleActions: "play none none none",
              },
        },
      );
    });
  }, [compact]);

  useCinematic(root, compact ? () => {} : animateCards, MOTION);

  function getQuantity(itemId: string) {
    return quantities[itemId] ?? 1;
  }

  function setQuantity(itemId: string, value: number) {
    setQuantities((current) => ({ ...current, [itemId]: Math.max(1, Math.min(20, value)) }));
  }

  function handleAdd(item: PublicMenuItem, form: HTMLFormElement) {
    const data = new FormData(form);
    const selections: CartSelection[] = item.optionGroups.flatMap((group) => {
      const choiceId = String(data.get(group.id) ?? "");
      return choiceId ? [{ groupId: group.id, choiceId }] : [];
    });
    addItem(item, selections, getQuantity(item.id));
    form.reset();
    setQuantity(item.id, 1);
  }

  function categoryLabel(category: string) {
    if (category === "drink") return t("categoryDrink");
    if (category === "food") return t("categoryFood");
    return category;
  }

  const categoryLabels = {
    all: t("categoryAll"),
    food: t("categoryFood"),
    drink: t("categoryDrink"),
  };

  const gridClass = compact
    ? "grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3"
    : "grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3";

  return (
    <div ref={root} className="space-y-6 md:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex w-full max-w-md rounded-2xl border border-line/80 bg-canvas/50 p-1 shadow-[inset_0_1px_0_rgb(255_255_255_/_0.06)] sm:w-auto"
          role="tablist"
          aria-label={t("menuTitle")}
        >
          {(["all", "food", "drink"] as const).map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={activeCategory === category}
              onClick={() => setActiveCategory(category)}
              className={`flex-1 rounded-xl px-4 py-2.5 text-center text-[0.58rem] font-medium uppercase tracking-[0.18em] transition-all duration-200 sm:px-5 ${
                activeCategory === category
                  ? "bg-paper text-canvas shadow-[0_8px_24px_rgb(8_43_45_/_0.18)]"
                  : "text-mist hover:text-paper"
              }`}
            >
              {categoryLabels[category]}
            </button>
          ))}
        </div>
        {!empty && visibleItems.length > 0 ? (
          <p className="text-sm text-mist">{t("menuItemCount", { count: visibleItems.length })}</p>
        ) : null}
      </div>

      {empty ? (
        <div
          className="rounded-3xl border border-dashed border-line bg-canvas/40 px-8 py-14 text-center text-sm leading-7 text-mist"
          role="status"
        >
          {t("menuEmpty")}
        </div>
      ) : null}

      <div className={gridClass}>
        {visibleItems.map((item) => {
          const drink = item.category === "drink";
          return (
            <form
              key={item.id}
              data-menu-card
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line/25 bg-surface shadow-[0_2px_16px_rgb(8_43_45_/_0.05)] transition-[transform,box-shadow] duration-300 hover:border-line/45 hover:shadow-[0_12px_40px_rgb(8_43_45_/_0.1)] sm:rounded-[1.25rem]"
              onSubmit={(event) => {
                event.preventDefault();
                handleAdd(item, event.currentTarget);
              }}
            >
              <div className="relative aspect-square w-full overflow-hidden bg-canvas/40 sm:aspect-[6/5]">
                <Image
                  src={item.image}
                  alt={item.name[locale]}
                  fill
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                  sizes="(max-width: 640px) 50vw, (max-width: 1280px) 50vw, 33vw"
                />
                <button
                  type="submit"
                  className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-paper text-canvas shadow-[0_4px_14px_rgb(8_43_45_/_0.35)] transition-transform active:scale-95 sm:bottom-3 sm:right-3 sm:hidden"
                  aria-label={t("addToCart")}
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-2 px-2.5 pb-2.5 pt-2 sm:gap-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[0.58rem] font-medium uppercase tracking-[0.14em] text-mist">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${drink ? "bg-signal" : "bg-paper"}`}
                        aria-hidden
                      />
                      {categoryLabel(item.category)}
                    </p>
                    <h3 className="mt-1 line-clamp-2 text-[0.8rem] font-normal leading-snug tracking-[-0.01em] text-paper sm:text-base sm:leading-tight md:text-lg">
                      {item.name[locale]}
                    </h3>
                  </div>
                  <p className="shrink-0 pt-4 text-xs font-medium tabular-nums tracking-tight text-paper sm:text-sm">
                    <span className="text-[0.6rem] font-normal text-mist sm:text-[0.65rem]">{item.currency}</span>{" "}
                    {item.price}
                  </p>
                </div>

                <p className="line-clamp-1 text-[0.65rem] leading-snug text-mist sm:line-clamp-2 sm:text-[0.72rem] sm:leading-relaxed">
                  {item.description[locale]}
                </p>

                {item.optionGroups.length > 0 ? (
                  <div className="grid grid-cols-1 gap-1.5 border-t border-line/40 pt-2 sm:gap-2 md:grid-cols-2">
                    {item.optionGroups.map((group) => (
                      <label key={group.id} className="block text-[0.5rem] font-medium uppercase tracking-[0.16em] text-mist">
                        {group.name[locale]}
                        <select className={selectField} name={group.id} required={group.required} defaultValue="">
                          <option value="">{t("choose")}</option>
                          {group.choices.map((choice) => (
                            <option key={choice.id} value={choice.id}>
                              {choice.name[locale]}
                              {choice.priceDelta ? ` +${choice.priceDelta}` : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                ) : null}

                <div
                  className={`mt-auto flex items-center gap-2 border-line/40 pt-1 sm:gap-3 sm:border-t sm:pt-2.5 ${item.optionGroups.length > 0 ? "border-t" : ""}`}
                >
                  <div className="flex items-center gap-0.5 sm:gap-1" role="group" aria-label={t("quantity")}>
                    <button
                      type="button"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-mist transition-colors hover:bg-canvas hover:text-paper sm:h-8 sm:w-8"
                      onClick={() => setQuantity(item.id, getQuantity(item.id) - 1)}
                      aria-label={t("quantity")}
                    >
                      <Minus className="h-3 w-3" strokeWidth={2.5} />
                    </button>
                    <span className="w-6 text-center text-xs tabular-nums text-paper sm:w-7 sm:text-sm">
                      {getQuantity(item.id)}
                    </span>
                    <button
                      type="button"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-mist transition-colors hover:bg-canvas hover:text-paper sm:h-8 sm:w-8"
                      onClick={() => setQuantity(item.id, getQuantity(item.id) + 1)}
                      aria-label={t("quantity")}
                    >
                      <Plus className="h-3 w-3" strokeWidth={2.5} />
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="group/btn ml-auto hidden min-h-[36px] items-center justify-center gap-2 rounded-full bg-paper px-5 text-canvas transition-colors hover:bg-paper/90 sm:inline-flex"
                    aria-label={t("addToCart")}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden />
                    <span className="text-[0.52rem] font-medium uppercase tracking-[0.18em]">{t("addToCart")}</span>
                  </button>
                </div>
              </div>
            </form>
          );
        })}
      </div>
    </div>
  );
}