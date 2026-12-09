import type { PublicMenuItem } from "@/components/dining/restaurant-cart-types";

type MenuRecord = {
  _id: { toString(): string };
  name: PublicMenuItem["name"];
  description: PublicMenuItem["description"];
  price: number;
  currency: string;
  category: string;
  sortOrder: number;
  optionGroups: PublicMenuItem["optionGroups"];
};

export function mapPublicMenuItems(items: MenuRecord[]): PublicMenuItem[] {
  return items.map((item) => ({
    id: String(item._id),
    name: item.name,
    description: item.description,
    price: item.price,
    currency: item.currency,
    category: item.category,
    sortOrder: item.sortOrder,
    optionGroups: item.optionGroups ?? [],
  }));
}
