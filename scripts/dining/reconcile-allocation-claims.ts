#!/usr/bin/env npx tsx
/**
 * Allocation claim reconciliation (preflight | dry-run | apply).
 *
 *   pnpm tsx scripts/dining/reconcile-allocation-claims.ts preflight
 *   pnpm tsx scripts/dining/reconcile-allocation-claims.ts dry-run
 *   pnpm tsx scripts/dining/reconcile-allocation-claims.ts apply
 *
 * Never run apply against production without owner approval.
 */
import {
  auditReservationAllocations,
  reconcileReservationAllocations,
} from "@/server/services/dining-allocation-reconcile";

const mode = (process.argv[2] ?? "preflight") as "preflight" | "dry-run" | "apply";

async function main() {
  if (mode === "preflight") {
    const report = await auditReservationAllocations();
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  if (mode !== "dry-run" && mode !== "apply") {
    console.error("Usage: preflight | dry-run | apply");
    process.exit(1);
  }
  const report = await reconcileReservationAllocations({ mode, actorId: "reconcile-script" });
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});