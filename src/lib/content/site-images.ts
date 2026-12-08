/** Curated architectural and coastal lifestyle photographs in `public/images`. */
export const SITE_IMAGES = {
  terraceMorning: "/images/beach-terrace-morning.webp",
  beachPergola: "/images/beach-sand-pergola.webp",
  terraceSunset: "/images/beach-terrace-sunset.webp",
  thatchedLounge: "/images/thatched-lounge.jpeg",
  oceanBedroom: "/images/ocean-view-bedroom.webp",
  oceanTubBalcony: "/images/ocean-balcony-soaking-tub.webp",
  beachPavilion: "/images/beach-pavilion-restaurant.webp",
  cafeBreakfast: "/images/Tropical Café Breakfast by the Beach.webp",
  loungeCoffee: "/images/Tropical Resort Lounge with Coffee.webp",
} as const;

export type SiteImageSlot = keyof typeof SITE_IMAGES;

export function siteImage(slot: SiteImageSlot) {
  return encodeURI(SITE_IMAGES[slot]);
}
