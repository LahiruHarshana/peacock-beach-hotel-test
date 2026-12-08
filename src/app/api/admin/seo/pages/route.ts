import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireSeoRead } from "@/lib/auth/analytics-permissions";
import { loadSeoPageInventory } from "@/server/services/seo-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireSeoRead(req);
    const locale = new URL(req.url).searchParams.get("locale") ?? undefined;
    const rows = await loadSeoPageInventory();
    const filtered = locale ? rows.filter((row) => row.locale === locale) : rows;
    return jsonSuccess({ pages: filtered, total: filtered.length }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}