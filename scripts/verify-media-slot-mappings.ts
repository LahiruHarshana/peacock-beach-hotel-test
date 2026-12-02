import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { buildWebsiteMediaSlotMappings } from "../src/lib/media/existing-website-media-registry";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..");

function main() {
  const mappings = buildWebsiteMediaSlotMappings();
  const issues: Array<{ slotKey: string; message: string }> = [];
  for (const slot of mappings) {
    const abs = resolve(repoRoot, "public", slot.publicPath.replace(/^\//, ""));
    if (!slot.publicPath.endsWith(".svg") && !existsSync(abs)) {
      issues.push({ slotKey: slot.slotKey, message: `Missing file: ${slot.publicPath}` });
    }
  }
  const out = resolve(repoRoot, "data/media-slot-verification.json");
  writeFileSync(
    out,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        slotCount: mappings.length,
        issues,
        slots: mappings.map((s) => ({
          slotKey: s.slotKey,
          publicPath: s.publicPath,
          proposedPublicId: s.proposedPublicId,
          page: s.page,
          section: s.section,
        })),
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Slots: ${mappings.length}, issues: ${issues.length}`);
  console.log(`Wrote ${out}`);
}

main();