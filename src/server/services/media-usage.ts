import "server-only";
import type { UserRole } from "@/lib/auth/roles";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import {
  filterMediaReferencesForRole,
  gatherMediaReferences,
  type MediaReference,
} from "@/server/services/media-reference-scan";

export type { MediaReference };

export type MediaUsageReferenceView = {
  resourceType: string;
  resourceId: string;
  field: string;
};

export type MediaUsageReport = {
  publicId: string;
  referenceCount: number;
  hiddenReferenceCount: number;
  references: MediaUsageReferenceView[];
  scanComplete: boolean;
  scanNotes: string[];
  deletionEligible: boolean;
  blockReason?: string;
};

export async function inspectMediaUsage(publicId: string): Promise<MediaUsageReport> {
  const scan = await gatherMediaReferences(publicId);
  const assetDoc = await (await getDb()).collection(COLLECTIONS.mediaAssets).findOne({ publicId });
  return buildUsageReport(scan, assetDoc);
}

export async function inspectMediaUsageForViewer(publicId: string, role: UserRole): Promise<MediaUsageReport> {
  const scan = await gatherMediaReferences(publicId);
  const { visible, hiddenCount } = filterMediaReferencesForRole(role, scan.references);
  const assetDoc = await (await getDb()).collection(COLLECTIONS.mediaAssets).findOne({ publicId });
  const report = buildUsageReport({ ...scan, references: scan.references }, assetDoc);
  return {
    ...report,
    references: visible.map(({ sensitivity, ...rest }) => {
      void sensitivity;
      return rest;
    }),
    hiddenReferenceCount: hiddenCount,
  };
}

export async function inspectMediaUsageInTransaction(publicId: string, session: import("mongodb").ClientSession) {
  return gatherMediaReferences(publicId, { session });
}

function buildUsageReport(
  scan: Awaited<ReturnType<typeof gatherMediaReferences>>,
  assetDoc: Record<string, unknown> | null,
): MediaUsageReport {
  let deletionEligible = scan.referenceCount === 0;
  let blockReason: string | undefined;
  if (assetDoc?.isProtected || assetDoc?.isExistingWebsiteAsset) {
    deletionEligible = false;
    blockReason = "Original website asset — protected from deletion.";
  } else if (scan.referenceCount > 0) {
    blockReason = `Asset is referenced in ${scan.referenceCount} known location(s).`;
    deletionEligible = false;
  } else if (!scan.scanComplete) {
    blockReason = "Reference scan incomplete.";
    deletionEligible = false;
  }

  return {
    publicId: scan.publicId,
    referenceCount: scan.referenceCount,
    hiddenReferenceCount: 0,
    references: scan.references.map(({ sensitivity, ...rest }) => {
      void sensitivity;
      return rest;
    }),
    scanComplete: scan.scanComplete,
    scanNotes: scan.scanNotes,
    deletionEligible,
    blockReason,
  };
}