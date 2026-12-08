export type LodgingJsonLdInput = {
  name: string;
  url: string;
  description?: string | null;
  address?: string | null;
  image?: string | null;
  telephone?: string | null;
};

export type HotelRoomJsonLdInput = {
  name: string;
  url: string;
  description?: string | null;
  image?: string | null;
  occupancy?: number;
};

export type RestaurantJsonLdInput = {
  name: string;
  url: string;
  description?: string | null;
  image?: string | null;
};

export type EventJsonLdInput = {
  name: string;
  url: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  locationName: string;
};

export type BreadcrumbItem = { name: string; url?: string };

export type FaqJsonLdItem = { question: string; answer: string };

function approved(value: string | null | undefined): string | undefined {
  const text = value?.trim();
  if (!text || text.includes("CONTENT REQUIRED")) return undefined;
  return text;
}

function stripContext(node: Record<string, unknown>) {
  const rest = { ...node };
  delete rest["@context"];
  return rest;
}

/** Combine multiple schema.org nodes in one script tag. */
export function seoJsonLdGraph(nodes: Record<string, unknown>[]) {
  return {
    "@context": "https://schema.org",
    "@graph": nodes.map((node) => stripContext(node)),
  };
}

/** LodgingBusiness with only non-placeholder fields. Ratings and prices are omitted. */
export function lodgingJsonLd(input: LodgingJsonLdInput) {
  const description = approved(input.description);
  const addressText = approved(input.address);
  const image = approved(input.image);
  const telephone = input.telephone?.trim() || undefined;
  return {
    "@context": "https://schema.org",
    "@type": "LodgingBusiness",
    name: input.name,
    url: input.url,
    ...(description ? { description } : {}),
    ...(addressText ? { address: addressText } : {}),
    ...(image ? { image } : {}),
    ...(telephone ? { telephone } : {}),
  };
}

export function hotelRoomJsonLd(input: HotelRoomJsonLdInput) {
  const description = approved(input.description);
  const image = approved(input.image);
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    name: input.name,
    url: input.url,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
    ...(input.occupancy && input.occupancy > 0
      ? { occupancy: { "@type": "QuantitativeValue", maxValue: input.occupancy } }
      : {}),
  };
}

export function restaurantJsonLd(input: RestaurantJsonLdInput) {
  const description = approved(input.description);
  const image = approved(input.image);
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: input.name,
    url: input.url,
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
  };
}

export function eventJsonLd(input: EventJsonLdInput) {
  const description = approved(input.description);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: input.name,
    url: input.url,
    startDate: input.startDate,
    endDate: input.endDate,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: input.locationName,
    },
    ...(description ? { description } : {}),
  };
}

export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.url ? { item: item.url } : {}),
    })),
  };
}

export function faqPageJsonLd(items: FaqJsonLdItem[]) {
  const mainEntity = items
    .map((item) => {
      const question = approved(item.question);
      const answer = approved(item.answer);
      if (!question || !answer) return null;
      return {
        "@type": "Question",
        name: question,
        acceptedAnswer: {
          "@type": "Answer",
          text: answer,
        },
      };
    })
    .filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity,
  };
}