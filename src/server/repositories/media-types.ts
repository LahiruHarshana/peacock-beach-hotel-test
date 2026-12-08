import type { ObjectId } from "mongodb";

export type MediaArchiveStatus = "ACTIVE" | "ARCHIVED";

export type MediaAssetDoc = {
  _id?: ObjectId;
  publicId: string;
  resourceType: "image" | "video" | string;
  secureUrl?: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  duration?: number;
  usage?: string;
  displayName?: string;
  description?: string;
  tags?: string[];
  collectionIds?: string[];
  altText?: { en?: string; ru?: string };
  originalFileName?: string;
  originalSourcePath?: string;
  mimeType?: string;
  checksum?: string;
  checksumAlgorithm?: string;
  cloudinaryAssetId?: string;
  isExistingWebsiteAsset?: boolean;
  isProtected?: boolean;
  archiveStatus?: MediaArchiveStatus;
  uploadedBy?: string;
  updatedBy?: string;
  version?: number;
  createdAt?: Date;
  updatedAt?: Date;
};

export type MediaCollectionDoc = {
  _id: ObjectId;
  slug: string;
  name: string;
  description?: string;
  system?: boolean;
  protected?: boolean;
  sortOrder?: number;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};