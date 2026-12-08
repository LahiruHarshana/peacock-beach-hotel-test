import { describe, expect, it } from "vitest";
import { isArchivalJpegTwin, type LocalMediaFileRecord } from "../../scripts/lib/existing-website-media-core";
import { proposedWebsiteImportPublicId } from "@/lib/media/website-import-ids";

function file(publicPath: string, format: string): LocalMediaFileRecord {
  return {
    originalFileName: publicPath.split("/").pop() ?? "",
    originalSourcePath: publicPath,
    publicPath,
    relativeRepoPath: `public${publicPath}`,
    mediaType: "image",
    format,
    width: null,
    height: null,
    bytes: 1,
    checksumSha256: "abc",
    storageLocation: "LOCAL_REPOSITORY",
    fileExists: true,
    proposedPublicId: proposedWebsiteImportPublicId(publicPath, "staging"),
    cloudinaryCategory: "general",
    importStatus: "pending",
  };
}

describe("isArchivalJpegTwin", () => {
  it("detects JPG master beside WebP live asset", () => {
    const webp = file("/p-images/ocean-suite-bedroom.webp", "webp");
    const jpg = file("/p-images/ocean-suite-bedroom.JPG", "jpg");
    expect(isArchivalJpegTwin(jpg, [webp, jpg])).toBe(true);
    expect(isArchivalJpegTwin(webp, [webp, jpg])).toBe(false);
  });

  it("uses distinct archival public IDs", () => {
    const path = "/p-images/ocean-suite-bedroom.JPG";
    const live = proposedWebsiteImportPublicId("/p-images/ocean-suite-bedroom.webp", "staging");
    const archival = proposedWebsiteImportPublicId(path, "staging", { archivalMaster: true });
    expect(archival).not.toBe(live);
    expect(archival).toContain("archival-master");
  });
});