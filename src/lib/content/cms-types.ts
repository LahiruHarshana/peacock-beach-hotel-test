import type { AdminPermission } from "@/lib/auth/roles";

export type ContentEntityKind =
  | "static_slot"
  | "room"
  | "event"
  | "menu_item"
  | "site_settings"
  | "repository_file";

export type ContentStudioSectionId =
  | "homepage"
  | "about"
  | "rooms"
  | "restaurant"
  | "events"
  | "reviews"
  | "contact"
  | "footer"
  | "settings"
  | "media_archive";

export type ContentMediaField = {
  key: string;
  label: string;
  previewPath?: string;
  publicId?: string | null;
  secureUrl?: string | null;
  displayOrder?: number;
  renderingSource: "hardcoded" | "database";
  isProtected: boolean;
  importStatus?: "registered" | "pending" | "local_only";
};

export type ContentEntityView = {
  entityKey: string;
  kind: ContentEntityKind;
  sectionId: ContentStudioSectionId;
  title: string;
  subtitle?: string;
  mediaFields: ContentMediaField[];
  locale: "all" | "en" | "ru";
  liveStatus?: string;
};

export type WebsiteContentDraftStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "PUBLISHED"
  | "ARCHIVED";

export type WebsiteContentDraftDoc = {
  _id: import("mongodb").ObjectId;
  entityKey: string;
  kind: ContentEntityKind;
  sectionId: ContentStudioSectionId;
  status: WebsiteContentDraftStatus;
  version: number;
  mediaFields: ContentMediaField[];
  snapshotAt: Date;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  reviewNote?: string;
  approvedBy?: string;
  approvedAt?: Date;
  publishedAt?: Date;
  approvedContentVersion?: number;
  translationFields?: Record<string, { en?: string; ru?: string }>;
};

export type ContentSectionDefinition = {
  id: ContentStudioSectionId;
  label: string;
  readPermission: AdminPermission;
  writePermission: AdminPermission;
};

export type ContentCompareRow = {
  key: string;
  kind: "media" | "text";
  status: "unchanged" | "changed" | "added" | "removed";
  label: string;
  live?: unknown;
  draft?: unknown;
};