export type MenuChoice = {
  id: string;
  name: { en: string; ru: string };
  priceDelta: number;
};

export type MenuOptionGroup = {
  id: string;
  name: { en: string; ru: string };
  required: boolean;
  choices: MenuChoice[];
};

export type PublicMenuItem = {
  id: string;
  name: { en: string; ru: string };
  description: { en: string; ru: string };
  price: number;
  currency: string;
  category: string;
  sortOrder?: number;
  image: string;
  optionGroups: MenuOptionGroup[];
};

export type CartSelection = { groupId: string; choiceId: string };

export type CartLine = {
  key: string;
  menuItemId: string;
  quantity: number;
  selections: CartSelection[];
  item: PublicMenuItem;
};

export function cartLineSignature(menuItemId: string, selections: CartSelection[]): string {
  const sorted = [...selections].sort(
    (a, b) => a.groupId.localeCompare(b.groupId) || a.choiceId.localeCompare(b.choiceId),
  );
  return `${menuItemId}:${JSON.stringify(sorted)}`;
}

export function unitPriceForLine(item: PublicMenuItem, selections: CartSelection[]): number {
  let unit = item.price;
  for (const selection of selections) {
    const group = item.optionGroups.find((g) => g.id === selection.groupId);
    const choice = group?.choices.find((c) => c.id === selection.choiceId);
    if (choice) unit += choice.priceDelta;
  }
  return unit;
}