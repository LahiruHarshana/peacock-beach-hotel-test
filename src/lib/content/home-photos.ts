/** Real hotel photographs in `public/images` and `public/new-img`. */
export const HOME_PHOTOS = {
  hero: "/p-images/balcony-freestanding-tub.webp",
  beach: "/images/beach-sand-pergola.webp",
  nightDining: "/images/beach-terrace-sunset.webp",
  terrace: "/images/beach-terrace-morning.webp",
  balcony: "/new-img/bedroom-ocean-balcony.webp",
  lounge: "/images/thatched-lounge.jpeg",
  bedroom: "/new-img/wooden-bedroom-towel-swan.webp",
  seaRoom: "/new-img/sea-view-bedroom-sunset.webp",
  courtyard: "/images/beach-pavilion-restaurant.webp",
  coast: "/images/ocean-balcony-soaking-tub.webp",
  oceanSuiteBedroom: "/p-images/ocean-suite-bedroom.webp",
  sunsetBalcony: "/p-images/sunset-balcony-from-bed.webp",
  oceanShowerTub: "/p-images/ocean-view-rain-shower.webp",
  balconyTub: "/p-images/balcony-freestanding-tub.webp",
} as const;

export type HomePhotoSlot = keyof typeof HOME_PHOTOS;

/** Every slot, stable order for carousels and placeholders. */
export const HOME_PHOTO_SLOTS: HomePhotoSlot[] = [
  "beach",
  "seaRoom",
  "coast",
  "bedroom",
  "terrace",
  "balcony",
  "lounge",
  "nightDining",
  "courtyard",
];

export function homePhoto(slot: HomePhotoSlot) {
  return encodeURI(HOME_PHOTOS[slot]);
}

export function allHomePhotoPaths() {
  return HOME_PHOTO_SLOTS.map((slot) => encodeURI(HOME_PHOTOS[slot]));
}
