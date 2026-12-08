/** Home “Room highlights” reel only — files in `public/new-img`. */
export const ROOM_HIGHLIGHT_IMAGES = [
  "/new-img/wooden-bedroom-towel-swan.webp",
  "/new-img/beige-tile-shower.webp",
  "/new-img/twin-beds-red-ceiling.webp",
  "/new-img/loft-bed-sea-view.webp",
  "/new-img/bedroom-ocean-balcony.webp",
  "/new-img/four-poster-canopy-bed.webp",
  "/new-img/sea-view-bedroom-sunset.webp",
] as const;

export function roomHighlightImage(index: number) {
  const path = ROOM_HIGHLIGHT_IMAGES[index % ROOM_HIGHLIGHT_IMAGES.length];
  return path ?? ROOM_HIGHLIGHT_IMAGES[0];
}
