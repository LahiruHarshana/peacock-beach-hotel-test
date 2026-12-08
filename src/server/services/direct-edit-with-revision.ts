import "server-only";
import type { ClientSession } from "mongodb";
import { runCmsTransaction } from "@/lib/content/cms-transactions";
import { recordDirectEditRevision } from "@/server/services/website-content-revisions";
import { writeAuditLog } from "@/server/audit/write-audit-log";

/**
 * Runs a versioned content mutation and its CMS revision record in one transaction when supported.
 */
export async function runDirectEditWithRevision(input: {
  entityKey: string;
  actorId: string;
  summary?: string;
  mutate: (session: ClientSession) => Promise<void>;
  audit?: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    requestId: string;
    summary: string;
  };
}) {
  await runCmsTransaction(async ({ session }) => {
    await input.mutate(session);
    await recordDirectEditRevision(
      {
        entityKey: input.entityKey,
        actorId: input.actorId,
        summary: input.summary,
      },
      session,
    );
    if (input.audit) {
      await writeAuditLog(input.audit, { session });
    }
  });
}