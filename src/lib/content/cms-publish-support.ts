import type { ContentEntityKind } from "@/lib/content/cms-types";

export type PublishSupportMatrix = {
  canPublish: boolean;
  publishMedia: boolean;
  publishText: boolean;
  revisionOnly: boolean;
  label: string;
  reason?: string;
};

export function getPublishSupport(kind: ContentEntityKind, entityKey: string): PublishSupportMatrix {
  switch (kind) {
    case "room":
      return {
        canPublish: true,
        publishMedia: true,
        publishText: true,
        revisionOnly: false,
        label: "Room (database)",
      };
    case "event":
      return {
        canPublish: true,
        publishMedia: true,
        publishText: true,
        revisionOnly: false,
        label: "Event (database)",
      };
    case "menu_item":
      return {
        canPublish: true,
        publishMedia: true,
        publishText: true,
        revisionOnly: false,
        label: "Menu item (database)",
      };
    case "site_settings":
      return {
        canPublish: true,
        publishMedia: true,
        publishText: true,
        revisionOnly: false,
        label: "Website settings (database)",
      };
    case "static_slot":
      return {
        canPublish: false,
        publishMedia: false,
        publishText: false,
        revisionOnly: true,
        label: "Code-managed media slot",
        reason: "Public site reads hardcoded paths in src/lib/content; publish does not change live imagery.",
      };
    case "repository_file":
      return {
        canPublish: false,
        publishMedia: false,
        publishText: false,
        revisionOnly: false,
        label: "Repository archive",
        reason: "Archival file — not a publishable content entity.",
      };
    default:
      return {
        canPublish: false,
        publishMedia: false,
        publishText: false,
        revisionOnly: false,
        label: "Unknown",
        reason: `Unsupported entity ${entityKey}`,
      };
  }
}