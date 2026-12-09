import catalog from "@/lib/dining/menu-catalog.json";

export type CatalogMenuItem = {
  category: string;
  sortOrder: number;
  name: { en: string; ru: string };
  description: { en: string; ru: string };
  price: number;
  currency: string;
};

export const MENU_CATEGORY_NAMES: readonly string[] = catalog.categories;

export const MENU_CATALOG_ITEMS: CatalogMenuItem[] = catalog.items;

const categoryRank = new Map(MENU_CATEGORY_NAMES.map((name, index) => [name, index]));

export function menuCategorySortIndex(category: string): number {
  return categoryRank.get(category) ?? Number.MAX_SAFE_INTEGER;
}

export function compareMenuItemsByCatalog(a: { category: string; sortOrder?: number }, b: { category: string; sortOrder?: number }) {
  const cat = menuCategorySortIndex(a.category) - menuCategorySortIndex(b.category);
  if (cat !== 0) return cat;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
}

export function isMenuCategoryName(value: string): value is (typeof MENU_CATEGORY_NAMES)[number] {
  return categoryRank.has(value);
}