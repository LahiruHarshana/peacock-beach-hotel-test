import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { createDraftFromLiveEntity } from "@/server/services/website-content-cms";
import { listTranslationGaps, listTranslatableEntities } from "@/server/services/website-content-translations";
import { assertEntityAccess } from "@/lib/content/cms-permissions";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read", req);
    const sp = new URL(req.url).searchParams;
    const entities = await listTranslatableEntities();
    const gaps = await listTranslationGaps();
    const q = sp.get("q")?.trim().toLowerCase() ?? "";
    const type = sp.get("type") ?? "";
    const missingOnly = sp.get("missingOnly") === "1";
    let filtered = entities;
    if (type) filtered = filtered.filter((row) => row.entityType === type);
    if (q) filtered = filtered.filter((row) => row.title.toLowerCase().includes(q) || row.entityKey.includes(q));
    if (missingOnly) {
      const gapKeys = new Set(gaps.map((g) => g.entityKey));
      filtered = filtered.filter((row) => gapKeys.has(row.entityKey));
    }
    return jsonSuccess({ entities: filtered, gaps, gapCount: gaps.length }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:write", req);
    const body = (await req.json()) as { entityKey?: string };
    if (!body.entityKey?.trim()) {
      return jsonError("VALIDATION_ERROR", "entityKey is required.", requestId, 422);
    }
    assertEntityAccess(user.role, body.entityKey.trim(), "write");
    const draft = await createDraftFromLiveEntity({
      entityKey: body.entityKey.trim(),
      actorId: user.id,
      role: user.role,
    });
    return jsonSuccess({ draft }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}