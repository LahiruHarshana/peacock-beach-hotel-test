import { describe, expect, it } from "vitest";
import {
  eventJsonLd,
  faqPageJsonLd,
  hotelRoomJsonLd,
  lodgingJsonLd,
  seoJsonLdGraph,
} from "@/lib/seo/jsonld";

describe("seo jsonld builders", () => {
  it("omits placeholder fields from lodging schema", () => {
    const node = lodgingJsonLd({
      name: "Peacock Beach Hotel",
      url: "https://example.com/en",
      description: "CONTENT REQUIRED",
      address: "CONTENT REQUIRED — address",
      telephone: "+94780000000",
    });
    expect(node).not.toHaveProperty("description");
    expect(node).not.toHaveProperty("address");
    expect(node).toMatchObject({ telephone: "+94780000000" });
  });

  it("builds hotel room occupancy when provided", () => {
    const node = hotelRoomJsonLd({
      name: "Sea View",
      url: "https://example.com/en/rooms/sea-view",
      occupancy: 2,
    });
    expect(node.occupancy).toMatchObject({ maxValue: 2 });
  });

  it("merges nodes into a graph", () => {
    const graph = seoJsonLdGraph([
      lodgingJsonLd({ name: "Hotel", url: "https://example.com/en" }),
      eventJsonLd({
        name: "Offer",
        url: "https://example.com/en/events/summer",
        startDate: "2026-01-01T00:00:00.000Z",
        endDate: "2026-01-02T00:00:00.000Z",
        locationName: "Peacock Beach Hotel",
      }),
    ]);
    expect(graph["@graph"]).toHaveLength(2);
    expect(graph["@graph"][0]).not.toHaveProperty("@context");
  });

  it("skips incomplete FAQ entities", () => {
    const node = faqPageJsonLd([
      { question: "Q?", answer: "A." },
      { question: "CONTENT REQUIRED", answer: "hidden" },
    ]);
    expect(node.mainEntity).toHaveLength(1);
  });
});