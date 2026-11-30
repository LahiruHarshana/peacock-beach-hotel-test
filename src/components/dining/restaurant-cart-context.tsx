"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  type CartLine,
  type CartSelection,
  type PublicMenuItem,
  cartLineSignature,
  unitPriceForLine,
} from "@/components/dining/restaurant-cart-types";

const STORAGE_KEY = "peacock-restaurant-cart-v1";

type PersistedLine = {
  key: string;
  menuItemId: string;
  quantity: number;
  selections: CartSelection[];
  item: PublicMenuItem;
};

type RestaurantCartContextValue = {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  currency: string;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: PublicMenuItem, selections: CartSelection[], quantity?: number) => void;
  updateQuantity: (key: string, delta: number) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
};

const RestaurantCartContext = createContext<RestaurantCartContextValue | null>(null);

function readStorage(): PersistedLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { lines?: PersistedLine[] };
    return Array.isArray(parsed.lines) ? parsed.lines : [];
  } catch {
    return [];
  }
}

function writeStorage(lines: PersistedLine[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ lines }));
  } catch {
    /* ignore quota */
  }
}

export function RestaurantCartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Rehydrate cart from sessionStorage once on the client (after SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sessionStorage restore
    setLines(readStorage());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeStorage(lines);
  }, [lines, hydrated]);

  const addItem = useCallback((item: PublicMenuItem, selections: CartSelection[], quantity = 1) => {
    const signature = cartLineSignature(item.id, selections);
    setLines((current) => {
      const existing = current.find(
        (line) => cartLineSignature(line.menuItemId, line.selections) === signature,
      );
      if (existing) {
        return current.map((line) =>
          line.key === existing.key ? { ...line, quantity: line.quantity + quantity } : line,
        );
      }
      return [
        ...current,
        {
          key: crypto.randomUUID(),
          menuItemId: item.id,
          quantity,
          selections,
          item,
        },
      ];
    });
    setDrawerOpen(true);
  }, []);

  const updateQuantity = useCallback((key: string, delta: number) => {
    setLines((current) =>
      current
        .map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const removeLine = useCallback((key: string) => {
    setLines((current) => current.filter((line) => line.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setLines([]);
  }, []);

  const itemCount = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);

  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + unitPriceForLine(line.item, line.selections) * line.quantity, 0),
    [lines],
  );

  const currency = lines[0]?.item.currency ?? "USD";

  const value = useMemo(
    () => ({
      lines,
      itemCount,
      subtotal,
      currency,
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem,
      updateQuantity,
      removeLine,
      clearCart,
    }),
    [lines, itemCount, subtotal, currency, drawerOpen, addItem, updateQuantity, removeLine, clearCart],
  );

  return <RestaurantCartContext.Provider value={value}>{children}</RestaurantCartContext.Provider>;
}

export function useRestaurantCart() {
  const ctx = useContext(RestaurantCartContext);
  if (!ctx) {
    throw new Error("useRestaurantCart must be used within RestaurantCartProvider");
  }
  return ctx;
}