import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

type Manifest = {
  generatedAt: string;
  localFiles: Array<{
    publicPath: string;
    relativeRepoPath: string;
    checksumSha256: string;
    fileExists?: boolean;
  }>;
};

function sha256File(absPath: string): string {
  const hash = createHash("sha256");
  hash.update(readFileSync(absPath));
  return hash.digest("hex");
}

function main() {
  const repoRoot = resolve(import.meta.dirname, "..");
  const manifestPath = join(repoRoot, "data/existing-website-media-manifest.json");
  if (!existsSync(manifestPath)) {
    console.error("Missing data/existing-website-media-manifest.json — run media inventory dry-run first.");
    process.exit(2);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
  let missing = 0;
  let mismatch = 0;
  let verified = 0;
  for (const file of manifest.localFiles) {
    const abs = join(repoRoot, file.relativeRepoPath);
    if (!existsSync(abs)) {
      missing++;
      console.error(`MISSING ${file.publicPath} (${file.relativeRepoPath})`);
      continue;
    }
    const actual = sha256File(abs);
    if (actual !== file.checksumSha256) {
      mismatch++;
      console.error(`MISMATCH ${file.publicPath} expected=${file.checksumSha256} actual=${actual}`);
      continue;
    }
    verified++;
  }
  console.log(
    JSON.stringify(
      {
        manifestGeneratedAt: manifest.generatedAt,
        verified,
        missing,
        mismatch,
        note:
          "Compares working tree files to data/existing-website-media-manifest.json. This proves consistency with the manifest capture date — not an independently approved historical baseline unless the manifest was owner-approved.",
      },
      null,
      2,
    ),
  );
  process.exit(missing > 0 || mismatch > 0 ? 1 : 0);
}

main();