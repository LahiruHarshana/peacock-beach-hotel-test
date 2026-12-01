import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";

export type AuditListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  action?: string;
  targetType?: string;
  from?: string;
  to?: string;
  actorId?: string;
};

export async function listAuditDistinctValues() {
  const db = await getDb();
  const [actions, targetTypes, actorIds] = await Promise.all([
    db.collection(COLLECTIONS.auditLogs).distinct("action"),
    db.collection(COLLECTIONS.auditLogs).distinct("targetType"),
    db.collection(COLLECTIONS.auditLogs).distinct("actorId", { maxTimeMS: 5000 }),
  ]);
  return {
    actions: actions.map(String).sort(),
    targetTypes: targetTypes.map(String).sort(),
    actorIds: actorIds.map(String).filter(Boolean).sort().slice(0, 100),
  };
}

export async function listAuditLogsForAdmin(query: AuditListQuery = {}) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 50, 100);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.action?.trim()) filter.action = query.action.trim();
  if (query.targetType?.trim()) filter.targetType = query.targetType.trim();
  if (query.actorId?.trim()) filter.actorId = query.actorId.trim();
  const atRange: { $gte?: Date; $lte?: Date } = {};
  if (query.from?.trim()) atRange.$gte = new Date(`${query.from.trim()}T00:00:00.000Z`);
  if (query.to?.trim()) atRange.$lte = new Date(`${query.to.trim()}T23:59:59.999Z`);
  if (atRange.$gte || atRange.$lte) filter.at = atRange;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { summary: { $regex: pattern, $options: "i" } },
      { targetId: { $regex: pattern, $options: "i" } },
      { action: { $regex: pattern, $options: "i" } },
    ];
  }
  const items = await db
    .collection(COLLECTIONS.auditLogs)
    .find(filter)
    .sort({ at: -1 })
    .skip(skip)
    .limit(limit)
    .project({
      at: 1,
      action: 1,
      targetType: 1,
      targetId: 1,
      summary: 1,
      actorId: 1,
    })
    .toArray();
  const total = await db.collection(COLLECTIONS.auditLogs).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}