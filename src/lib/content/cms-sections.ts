import type { ContentSectionDefinition, ContentStudioSectionId } from "@/lib/content/cms-types";

export const CONTENT_STUDIO_SECTIONS: ContentSectionDefinition[] = [
  { id: "homepage", label: "Homepage", readPermission: "content:read", writePermission: "content:write" },
  { id: "about", label: "About", readPermission: "content:read", writePermission: "content:write" },
  { id: "rooms", label: "Rooms", readPermission: "rooms:read", writePermission: "rooms:write" },
  { id: "restaurant", label: "Restaurant", readPermission: "dining:read", writePermission: "dining:write" },
  { id: "events", label: "Events", readPermission: "events:read", writePermission: "events:write" },
  { id: "reviews", label: "Reviews", readPermission: "reviews:read", writePermission: "reviews:moderate" },
  { id: "contact", label: "Contact", readPermission: "content:read", writePermission: "content:write" },
  { id: "footer", label: "Footer", readPermission: "content:read", writePermission: "content:write" },
  { id: "settings", label: "Website settings", readPermission: "users:manage", writePermission: "users:manage" },
  { id: "media_archive", label: "All repository media", readPermission: "content:read", writePermission: "content:write" },
];

export function sectionById(id: ContentStudioSectionId) {
  return CONTENT_STUDIO_SECTIONS.find((section) => section.id === id);
}