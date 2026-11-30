import { RestaurantCartDrawer } from "@/components/dining/restaurant-cart-drawer";
import { RestaurantCartFab } from "@/components/dining/restaurant-cart-fab";
import { RestaurantCartProvider } from "@/components/dining/restaurant-cart-context";
import type { ChildrenProps } from "@/types/page-props";

export default function RestaurantRouteLayout({ children }: ChildrenProps) {
  return (
    <RestaurantCartProvider>
      {children}
      <RestaurantCartFab />
      <RestaurantCartDrawer />
    </RestaurantCartProvider>
  );
}