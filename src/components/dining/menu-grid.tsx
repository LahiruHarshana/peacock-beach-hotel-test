"use client";

import { Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCinematic } from "@/components/site/motion/use-cinematic";
import { MOTION } from "@/components/site/motion/home/constants";
import { useRestaurantCart } from "@/components/dining/restaurant-cart-context";
import type { CartSelection, PublicMenuItem } from "@/components/dining/restaurant-cart-types";
import {
  MENU_CATEGORY_NAMES,
  compareMenuItemsByCatalog,
} from "@/lib/dining/menu-catalog";
import { RestaurantDisplayTitle } from "@/components/site/restaurant/restaurant-ui";

const selectField =
  "mt-1.5 h-10 w-full appearance-none rounded-lg border border-line/80 bg-canvas px-2.5 text-xs text-paper shadow-[inset_0_1px_0_rgb(255_255_255_/_0.04)] transition-[border-color,box-shadow] focus:border-signal focus:outline-none focus:ring-2 focus:ring-signal/20 sm:mt-2.5 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm";

const chipClass = (active: boolean) =>
  `shrink-0 snap-start rounded-full border px-4 py-2 text-[0.58rem] font-medium uppercase tracking-[0.14em] transition-all duration-200 ${
    active
      ? "border-paper bg-paper text-canvas shadow-[0_6px_20px_rgb(8_43_45_/_0.15)]"
      : "border-line/70 bg-canvas/60 text-mist hover:border-line hover:text-paper"
  }`;

function formatPrice(price: number) {
  return price.toLocaleString(undefined, { maximumFractionDigits: 0 });
}

function MenuOptionFields({
  item,
  locale,
  t,
}: {
  item: PublicMenuItem;
  locale: "en" | "ru";
  t: ReturnType<typeof useTranslations<"Dining">>;
}) {
  if (item.optionGroups.length === 0) return null;
  return (
    <div className="grid grid-cols-1 gap-2">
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
  );
}

function MenuQuantityStepper({
  quantity,
  onQuantityChange,
  t,
  large = false,
}: {
  quantity: number;
  onQuantityChange: (delta: number) => void;
  t: ReturnType<typeof useTranslations<"Dining">>;
  large?: boolean;
}) {
  const btn = large ? "h-11 w-11 min-h-[44px] min-w-[44px]" : "h-7 w-7 sm:h-8 sm:w-8";
  return (
    <div className="flex items-center gap-1" role="group" aria-label={t("quantity")}>
      <button
        type="button"
        className={`flex ${btn} items-center justify-center rounded-xl border border-line/70 text-paper transition-colors hover:bg-canvas`}
        onClick={() => onQuantityChange(-1)}
        aria-label={t("quantity")}
      >
        <Minus className="h-4 w-4" strokeWidth={2.5} />
      </button>
      <span className="min-w-8 text-center text-sm font-medium tabular-nums text-paper">{quantity}</span>
      <button
        type="button"
        className={`flex ${btn} items-center justify-center rounded-xl border border-line/70 text-paper transition-colors hover:bg-canvas`}
        onClick={() => onQuantityChange(1)}
        aria-label={t("quantity")}
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
      </button>
    </div>
  );
}

function MenuItemMobileRow({
  item,
  locale,
  quantity,
  onQuantityChange,
  onAdd,
  t,
}: {
  item: PublicMenuItem;
  locale: "en" | "ru";
  quantity: number;
  onQuantityChange: (delta: number) => void;
  onAdd: (form: HTMLFormElement) => void;
  t: ReturnType<typeof useTranslations<"Dining">>;
}) {
  return (
    <form
      data-menu-card
      className="border-b border-line/30 py-4 last:border-b-0"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(event.currentTarget);
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="min-w-0 text-base font-medium leading-snug text-paper">{item.name[locale]}</h4>
        <p className="shrink-0 text-right text-sm font-semibold tabular-nums text-paper">
          <span className="mr-1 text-[0.6rem] font-normal uppercase text-mist">{item.currency}</span>
          {formatPrice(item.price)}
        </p>
      </div>
      {item.description[locale]?.trim() ? (
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-mist">{item.description[locale]}</p>
      ) : null}
      <div className="mt-3 space-y-3">
        <MenuOptionFields item={item} locale={locale} t={t} />
        <div className="flex items-center gap-2">
          <MenuQuantityStepper
            quantity={quantity}
            onQuantityChange={onQuantityChange}
            t={t}
            large
          />
          <button
            type="submit"
            className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-paper px-3 text-canvas active:scale-[0.98]"
            aria-label={t("addToCart")}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden />
            <span className="text-[0.62rem] font-medium uppercase tracking-[0.16em]">{t("addToCart")}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

function MenuItemCard({
  item,
  locale,
  quantity,
  onQuantityChange,
  onAdd,
  t,
}: {
  item: PublicMenuItem;
  locale: "en" | "ru";
  quantity: number;
  onQuantityChange: (delta: number) => void;
  onAdd: (form: HTMLFormElement) => void;
  t: ReturnType<typeof useTranslations<"Dining">>;
}) {
  return (
    <form
      data-menu-card
      className="group hidden min-w-0 flex-col rounded-2xl border border-line/25 bg-surface p-4 shadow-[0_2px_16px_rgb(8_43_45_/_0.05)] transition-[transform,box-shadow] duration-300 hover:border-line/45 hover:shadow-[0_12px_40px_rgb(8_43_45_/_0.1)] md:flex sm:rounded-[1.25rem] sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(event.currentTarget);
      }}
    >
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <h4 className="min-w-0 text-base font-medium leading-snug tracking-[-0.02em] text-paper sm:text-lg">
            {item.name[locale]}
          </h4>
          <p className="shrink-0 text-right text-sm font-medium tabular-nums text-paper sm:text-base">
            <span className="block text-[0.6rem] font-normal uppercase tracking-wider text-mist sm:text-[0.65rem]">
              {item.currency}
            </span>
            {formatPrice(item.price)}
          </p>
        </div>

        {item.description[locale]?.trim() ? (
          <p className="text-sm leading-relaxed text-mist">{item.description[locale]}</p>
        ) : null}

        <div className="border-t border-line/40 pt-2">
          <MenuOptionFields item={item} locale={locale} t={t} />
        </div>

        <div className="mt-auto flex items-center gap-2 border-t border-line/40 pt-3 sm:gap-3 sm:pt-3.5">
          <MenuQuantityStepper quantity={quantity} onQuantityChange={onQuantityChange} t={t} />

          <button
            type="submit"
            className="group/btn ml-auto inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-paper px-4 text-canvas transition-colors hover:bg-paper/90 sm:min-h-[44px] sm:px-5"
            aria-label={t("addToCart")}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden />
            <span className="text-[0.56rem] font-medium uppercase tracking-[0.18em] sm:text-[0.58rem]">
              {t("addToCart")}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
}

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
  const [empty, setEmpty] = useState(initialItems ? initialItems.length === 0 : false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PublicMenuItem[] | null>(null);
  const [searching, setSearching] = useState(false);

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

  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!searchQuery) {
      setSearchResults(null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    void fetch(`/api/dining/menu?q=${encodeURIComponent(searchQuery)}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (body.ok) setSearchResults(body.data as PublicMenuItem[]);
        else setSearchResults([]);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSearchResults([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });

    return () => controller.abort();
  }, [searchQuery]);

  const itemsByCategory = useMemo(() => {
    const sorted = [...items].sort(compareMenuItemsByCatalog);
    const byCategory = new Map<string, PublicMenuItem[]>();
    for (const item of sorted) {
      const list = byCategory.get(item.category) ?? [];
      list.push(item);
      byCategory.set(item.category, list);
    }
    return byCategory;
  }, [items]);

  const availableCategories = useMemo(
    () => MENU_CATEGORY_NAMES.filter((name) => itemsByCategory.has(name)),
    [itemsByCategory],
  );

  useEffect(() => {
    if (availableCategories.length === 0) return;
    if (!selectedCategory || !availableCategories.includes(selectedCategory)) {
      setSelectedCategory(availableCategories[0]!);
    }
  }, [availableCategories, selectedCategory]);

  const isSearchActive = searchQuery.length > 0;
  const visibleItems = isSearchActive
    ? (searchResults ?? [])
    : (itemsByCategory.get(selectedCategory) ?? []);

  const animateCards = useCallback((gsap: typeof import("gsap").default) => {
    const container = root.current;
    if (!container) return;
    const cards = gsap.utils.toArray<HTMLElement>("[data-menu-card]", container);
    if (cards.length === 0) return;
    cards.forEach((card, index) => {
      gsap.fromTo(
        card,
        { y: 16, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.45,
          ease: "power2.out",
          delay: Math.min(index * 0.04, 0.2),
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

  const desktopGridClass = compact
    ? "hidden md:grid md:grid-cols-2 md:gap-5 xl:grid-cols-3"
    : "hidden md:grid md:grid-cols-2 md:gap-6 xl:grid-cols-3";

  const panelTitle = isSearchActive ? t("menuSearchLabel") : selectedCategory;

  return (
    <div ref={root} className="space-y-6 pb-28 md:pb-0">
      <div className="sticky top-[4.5rem] z-20 space-y-3 rounded-2xl border border-line/40 bg-canvas/92 p-3 shadow-[0_8px_32px_rgb(8_43_45_/_0.08)] backdrop-blur-md sm:top-20 sm:p-4">
        <label className="relative block">
          <span className="sr-only">{t("menuSearchLabel")}</span>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mist"
            aria-hidden
          />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t("menuSearchPlaceholder")}
            className="h-11 w-full rounded-xl border border-line/80 bg-surface/80 pl-10 pr-4 text-sm text-paper placeholder:text-mist/60 focus:border-signal focus:outline-none focus:ring-2 focus:ring-signal/20"
            autoComplete="off"
            enterKeyHint="search"
          />
        </label>

        {!isSearchActive ? (
          <div>
            <p className="mb-2 text-[0.55rem] font-medium uppercase tracking-[0.2em] text-mist">
              {t("menuBrowseCategories")}
            </p>
            <div
              className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label={t("menuBrowseCategories")}
            >
              {availableCategories.map((category) => (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === category}
                  onClick={() => setSelectedCategory(category)}
                  className={chipClass(selectedCategory === category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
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

      {!empty ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <RestaurantDisplayTitle as="h3" className="text-[clamp(1.25rem,2.2vw,1.75rem)] leading-tight">
              {panelTitle}
            </RestaurantDisplayTitle>
            <p className="text-sm text-mist">
              {searching
                ? "…"
                : t("menuItemCount", { count: visibleItems.length })}
            </p>
          </div>

          {isSearchActive && !searching && visibleItems.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line/60 bg-canvas/30 px-6 py-10 text-center text-sm text-mist">
              {t("menuSearchNoResults")}
            </p>
          ) : null}

          {visibleItems.length > 0 ? (
            <div key={isSearchActive ? `search-${searchQuery}` : selectedCategory}>
              <div className="md:hidden">
                {visibleItems.map((item) => (
                  <MenuItemMobileRow
                    key={item.id}
                    item={item}
                    locale={locale}
                    quantity={getQuantity(item.id)}
                    onQuantityChange={(delta) => setQuantity(item.id, getQuantity(item.id) + delta)}
                    onAdd={(form) => handleAdd(item, form)}
                    t={t}
                  />
                ))}
              </div>
              <div className={desktopGridClass}>
                {visibleItems.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    locale={locale}
                    quantity={getQuantity(item.id)}
                    onQuantityChange={(delta) => setQuantity(item.id, getQuantity(item.id) + delta)}
                    onAdd={(form) => handleAdd(item, form)}
                    t={t}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}