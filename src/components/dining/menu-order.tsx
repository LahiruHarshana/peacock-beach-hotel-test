"use client";

import { MenuGrid } from "@/components/dining/menu-grid";
import type { PublicMenuItem } from "@/components/dining/restaurant-cart-types";

/** Full-width menu listing; cart and checkout live in the restaurant route layout. */
export function MenuOrder({ initialItems }: { initialItems?: PublicMenuItem[] }) {
  return <MenuGrid initialItems={initialItems} />;
}