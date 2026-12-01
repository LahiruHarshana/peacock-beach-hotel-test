/** Peacock Beach Hotel — used when mapUrl has no embeddable coordinates. */
export const PEACOCK_HOTEL_MAP = {
  lat: 6.0095406,
  lng: 80.2500777,
  zoom: 17,
} as const;

function isGoogleMapsHost(hostname: string): boolean {
  return (
    hostname === "maps.google.com" ||
    hostname.endsWith(".google.com") ||
    hostname === "maps.app.goo.gl" ||
    hostname === "goo.gl"
  );
}

function parseLatLngFromUrl(url: URL): { lat: number; lng: number } | null {
  const at = url.pathname.match(/@(-?\d+\.?\d*),(-?\d+\.?\d*)(?:,|$)/);
  if (at) {
    const lat = Number(at[1]);
    const lng = Number(at[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  }
  const q = url.searchParams.get("q");
  if (q) {
    const coords = q.match(/^(-?\d+\.?\d*),(-?\d+\.?\d*)$/);
    if (coords) {
      const lat = Number(coords[1]);
      const lng = Number(coords[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
  }
  return null;
}

function buildEmbedUrl(lat: number, lng: number, zoom = PEACOCK_HOTEL_MAP.zoom): string {
  return `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}

export type ResolvedContactMap = {
  /** Link opened by “Directions” and address row. */
  directionsUrl: string | null;
  /** Safe iframe src when coordinates or output=embed are available. */
  embedUrl: string | null;
};

/**
 * Split site settings mapUrl into a visitor-facing directions link and an embeddable map URL.
 * Share links (goo.gl / maps.app.goo.gl) are directions-only; the iframe uses parsed coords or the hotel pin.
 */
export function resolveContactMap(mapUrl: string | null | undefined): ResolvedContactMap {
  if (!mapUrl?.trim()) {
    return { directionsUrl: null, embedUrl: null };
  }
  const trimmed = mapUrl.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { directionsUrl: null, embedUrl: null };
  }
  if (!isGoogleMapsHost(url.hostname)) {
    return { directionsUrl: trimmed, embedUrl: null };
  }

  const directionsUrl = trimmed;
  const hasEmbedOutput = url.searchParams.get("output") === "embed" || url.searchParams.get("output") === "1";
  if (hasEmbedOutput) {
    return { directionsUrl, embedUrl: trimmed };
  }

  const parsed = parseLatLngFromUrl(url);
  if (parsed) {
    return { directionsUrl, embedUrl: buildEmbedUrl(parsed.lat, parsed.lng) };
  }

  return {
    directionsUrl,
    embedUrl: buildEmbedUrl(PEACOCK_HOTEL_MAP.lat, PEACOCK_HOTEL_MAP.lng),
  };
}