import { FOOD_PHOTOS } from "@/lib/content/food-photos";

const fallbackImages = Object.values(FOOD_PHOTOS);

/** Public path for a menu card; uses stored image or rotates through food photography by sort order. */
export function resolveMenuImage(image: string | null | undefined, sortOrder: number): string {
  const stored = image?.trim();
  if (stored) return stored.startsWith("http") ? stored : encodeURI(stored);
  if (fallbackImages.length === 0) return "/foods/plated-seared-fish.webp";
  const index = Math.abs(sortOrder) % fallbackImages.length;
  return encodeURI(fallbackImages[index]!);
}