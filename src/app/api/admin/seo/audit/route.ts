import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireSeoAudit } from "@/lib/auth/analytics-permissions";
import { runSeoTechnicalAudit } from "@/server/services/seo-admin";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireSeoAudit(req);
    const audit = await runSeoTechnicalAudit();
    return jsonSuccess(audit, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireSeoAudit(req);
    const audit = await runSeoTechnicalAudit();
    await writeAuditLog({
      action: "seo.audit.executed",
      targetType: "seo",
      targetId: "technical-audit",
      actorId: user.id,
      summary: `${audit.findings.length} findings`,
      requestId,
    });
    return jsonSuccess(audit, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}