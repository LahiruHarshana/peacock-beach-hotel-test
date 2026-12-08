/** Real culinary photographs in `public/foods`. */
export const FOOD_PHOTOS = {
  platedMedallion: "/foods/plated-medallion.webp",
  torchedCocktail: "/foods/torched-cocktail.webp",
  searedCatch: "/foods/plated-seared-fish.webp",
  kitchenFlame: "/foods/kitchen-pan-flame.webp",
  skilletToss: "/foods/skillet-toss.webp",
  searedSalmon: "/foods/seared-salmon.webp",
} as const;

export type FoodPhotoSlot = keyof typeof FOOD_PHOTOS;

export function foodPhoto(slot: FoodPhotoSlot) {
  return encodeURI(FOOD_PHOTOS[slot]);
}
