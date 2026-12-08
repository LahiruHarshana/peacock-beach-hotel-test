/** Real coastal guest lifestyle photographs in `public/girl`. */
export const GIRL_PHOTOS = {
  suiteBed: "/girl/guest-on-suite-bed.webp",
  soakingTub: "/girl/guest-in-soaking-tub.webp",
  balconyCurtain: "/girl/guest-at-balcony-curtain.webp",
  oceanSuite: "/girl/guest-in-ocean-suite.webp",
  beachfrontDining: "/girl/beachfront-dining.webp",
  pavilionLunch: "/girl/thatched-pavilion-lunch.webp",
} as const;

export type GirlPhotoSlot = keyof typeof GIRL_PHOTOS;

export function girlPhoto(slot: GirlPhotoSlot) {
  return GIRL_PHOTOS[slot];
}
